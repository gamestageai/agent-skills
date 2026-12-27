// The screens a player meets outside play: while it loads, between rounds, after today's play,
// with a bad connection, and on coming back. Each is made to happen by what this browser is
// answered, photographed, and measured. A play here is a test player's, as everywhere else.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CONTROLS, collectTimes, emptyPromise, isChoice, isEngine, isPlay, messageWithoutRound, offersRetry, offersStart, readScreen, roundKind, saysPlayed, withoutRound } from './between-rounds.mjs'
import { checkLoaded, gameFrame, openContext, openPage } from './browser.mjs'
import { unreadable } from './contrast.mjs'
import { STATES } from './findings.mjs'
import { hostCover, measure } from './measure.mjs'
import { rejectButton } from './start.mjs'

const LATE_MS = 3000 // how late each answer is on a slow connection
const SLOW_LOOK_MS = 8000 // when a player on one is looked at, still waiting
const STUCK_MS = 15_000 // how long a loading bar may still go once everything has been answered
const AT_ONCE = 4
const BOOT = '.gs-boot'
const UNAVAILABLE = '#gamestage-unavailable' // The client's own screen for a game that cannot load.
const PICK = 'button.pick, [data-pick], [data-gs-choice], .options button[data-option], [role="radio"], [data-guess-option]'

// A wide picture with no words of its own may be the name, so its screen is left to a person.
const noName = (screen, names) => Boolean(names[0]) && !screen.named && !screen.unnamed

const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
/** A state this game does not have, which is not one nobody looked at. */
class Absent extends Error {}

/**
 * Takes charge of what a visit is answered. `how` may change while the page is open:
 *   hold    "engine" never answers the server that marks plays, "all" never answers anything
 *   lateMs  how late each answer is
 *   fail    every request for data fails, as it does with no connection
 *   gap     what withoutRound() is asked for
 * Returns what the page asked for and was told: { kinds, asks, plays, chose, played, times, names }, and
 * release(), which must be called before the visit ends. A request still held when the browser
 * closes would be let through, unmarked, and a session asked for that way is a real player's.
 */
async function answer(game, target, how) {
  const waiting = new Set()
  let over = false
  const told = {
    kinds: new Set(), asks: 0, plays: 0, chose: false, played: false, times: new Set(), names: new Set(),
    release: () => {
      over = true
      return Promise.all([...waiting].map((route) => route.abort().catch(() => {})))
    },
  }
  const learn = (body, address = '') => {
    collectTimes(body, told.times)
    // The name in Studio, or the one the page's own Gamestage record gives before Studio answers.
    const name = body?.all?.display_name ?? (address.includes('/public/v1/platform/') ? body?.name : null)
    if (typeof name === 'string' && name.trim()) told.names.add(name.trim())
    if (address && saysPlayed(new URL(address), body)) told.played = true
  }
  await game.context.route('**/*', async (route) => {
    const request = route.request()
    if (!['xhr', 'fetch', 'eventsource'].includes(request.resourceType())) return route.fallback()
    const url = new URL(request.url())
    told.asks++
    const kind = roundKind(url)
    if (kind) told.kinds.add(kind)
    if (how.fail) return route.abort('internetdisconnected').catch(() => {})
    if (over) return route.abort().catch(() => {})
    if (how.hold === 'all' || (how.hold && isEngine(url))) return void waiting.add(route)
    if (how.lateMs) {
      waiting.add(route)
      await sleep(how.lateMs)
      if (over) return
      waiting.delete(route)
    }
    const play = request.method() === 'POST' && isPlay(url)
    if (play) told.plays++
    if (play && isChoice(url)) told.chose = true
    const instead = !how.gap ? null : play ? { status: 409, change: () => ({ message: 'quiz_closed', error: { code: 'round_closed', message: 'This round has closed.', retryable: false } }) } : request.method() === 'GET' ? withoutRound(url, how.gap) : null
    if (!instead) return route.fallback().catch(() => {})
    const real = instead.status ? null : await game.send(request).catch(() => null)
    if (!instead.status && real?.status !== 200) return route.fallback().catch(() => {})
    const origin = request.headers().origin
    const body = JSON.stringify(instead.change(real ? JSON.parse(real.body) : {}))
    await route.fulfill({ status: instead.status ?? 200, contentType: 'application/json', headers: { 'access-control-allow-origin': origin ?? '*', ...(origin ? { 'access-control-allow-credentials': 'true' } : {}) }, body }).catch(() => {})
  })
  game.context.on('response', async (response) => {
    if (/json/.test(response.headers()['content-type'] ?? '')) learn(await response.json().catch(() => null), response.url())
  })
  // A game served from a folder has no live connection to change (lib/network.mjs).
  if (!target.served) {
    await game.context.routeWebSocket(() => true, (socket) => {
      told.asks++
      if (how.fail) return void socket.close()
      if (how.hold === 'all') return
      const server = socket.connectToServer()
      socket.onMessage((message) => server.send(message))
      server.onMessage(async (message) => {
        const text = String(message)
        const mine = how.gap ? messageWithoutRound(text, how.gap) : text
        const json = mine && text.indexOf('{') > 0 ? mine.slice(mine.indexOf('{')) : null
        if (json) try { learn(JSON.parse(json)) } catch { /* not every message holds JSON */ }
        if (how.lateMs) await sleep(how.lateMs)
        if (mine !== null) socket.send(mine === text ? message : mine)
      })
    })
  }
  return told
}

const bootState = (frame) => frame.evaluate((boot) => {
  const cover = document.querySelector(boot)
  return cover?.checkVisibility({ opacityProperty: true }) && !cover.hasAttribute('data-done') ? { state: cover.dataset.state ?? 'loading', shown: cover.hasAttribute('data-reveal') } : null
}, BOOT).catch(() => null)

// The layer that is the whole screen, if there is one: nothing under it can be seen or pressed.
const coverOf = async (frame) => ((await frame.locator(UNAVAILABLE).isVisible().catch(() => false)) ? UNAVAILABLE : (await bootState(frame)) ? BOOT : null)
const read = async (frame, names = []) => frame.evaluate(readScreen, { controls: CONTROLS, names, cover: await coverOf(frame) })

const stuck = async (frame) => { const { busy, controls } = await read(frame); return busy && !controls.length }

// Waits until the loading screen, Gamestage's or the game's own, has gone or given up, passes a start gate, puts the consent
// card away, and waits for the words to stop changing.
async function arrive(page, target, { atMostMs = 22_000, stillMs = 1200 } = {}) {
  const until = Date.now() + atMostMs
  let frame = await gameFrame(page, target.hosted)
  await checkLoaded(frame)
  await page.waitForTimeout(700)
  const loading = async () => (await bootState(frame))?.state === 'loading' || (await stuck(frame).catch(() => true))
  while ((await loading()) && Date.now() < until) await page.waitForTimeout(200)
  frame = await gameFrame(page, target.hosted)
  if ((await bootState(frame))?.state === 'ready') await frame.locator(`${BOOT}__play`).click({ force: true, timeout: 3000 }).catch(() => {})
  await rejectButton(frame).click({ timeout: 2000 }).catch(() => {})
  let last = null
  let since = Date.now()
  while (Date.now() - since < stillMs && Date.now() < until + 5000) {
    const now = await frame.evaluate(() => document.body?.innerText ?? '').catch(() => null)
    if (now !== last) [last, since] = [now, Date.now()]
    await page.waitForTimeout(150)
  }
  return gameFrame(page, target.hosted)
}

// Starts a play in the way any player would: the control that offers it, then the first choice.
// Returns whether a play is under way: a choice made, or a play the server was asked for.
async function begin({ page, frame, told }) {
  const { controls } = await read(frame)
  const start = controls.find(offersStart)
  if (start) {
    await frame.locator(CONTROLS).nth(start.index).click({ timeout: 3000 }).catch(() => {})
    await page.waitForTimeout(1500)
  }
  const pick = frame.locator(PICK).filter({ visible: true }).first()
  const picked = await pick.click({ timeout: 1500 }).then(() => true, () => false)
  await page.waitForTimeout(1000)
  return picked || told.plays > 0
}

const ONWARDS = /^(finish|submit|lock|next|confirm|save|see|check|done|continue|enter|send)\b/i

// Plays to an end with the first choice every time. Returns whether it got there: a play
// the server was sent, and no choice left to make.
async function finish({ page, frame, told }) {
  if (!(await begin({ page, frame, told }))) return false
  for (let turn = 0; turn < 60; turn++) {
    const on = (await read(frame)).controls.find(({ name }) => ONWARDS.test(name))
    const pick = frame.locator(PICK).filter({ visible: true }).and(frame.locator(':not(:disabled):not([aria-disabled="true"]):not([aria-pressed="true"]):not([aria-checked="true"])')).first()
    if (on) await frame.locator(CONTROLS).nth(on.index).click({ timeout: 2000 }).catch(() => {})
    else if (await pick.count()) await pick.click({ timeout: 2000 }).catch(() => {})
    else return told.plays > 0
    await page.waitForTimeout(700)
  }
  return false
}

/**
 * Makes every state happen at every size. Returns
 *   { report, states: [{ state, size, seen, file?, why? }], sheets: [{ size, file }], byEye }
 * where `report` is in the quick check's form, and `seen` is "picture", "absent" when the
 * game has no such state, or "not seen". A sheet is one picture of every state at a size,
 * each under its name, for a judge who can be given only a few pictures. `save` is given the
 * same after every state, so a run that is stopped keeps what it saw.
 */
export async function outsidePlay({ browser, target, sizes, scenarios = [], options, out, save = () => {} }) {
  const report = []
  const states = []
  const sheets = []
  const byEye = []
  const scratch = await browser.newPage()
  let kinds = new Set()
  // The states so far, with one nobody has reached yet said to be not seen.
  const soFar = () => {
    const reached = (state, size) => states.some((each) => each.state === state && each.size === size)
    const missing = STATES.flatMap((state) => sizes.map(({ width, height }) => ({ state, size: `${width}x${height}`, seen: 'not seen', why: 'The check was stopped before it got here.' }))).filter(({ state, size }) => !reached(state, size))
    return { report, states: [...states, ...missing].sort((a, b) => STATES.indexOf(a.state) - STATES.indexOf(b.state)), sheets, byEye }
  }

  const visit = async (size, how, work) => {
    const phone = size.width < 768
    let told = null
    const game = await openContext(browser, target, { viewport: { width: size.width, height: size.height }, deviceScaleFactor: 2, isMobile: phone, hasTouch: phone, ...(options['reduced-motion'] ? { reducedMotion: 'reduce' } : {}) })
    try {
      told = await answer(game, target, how)
      const page = await game.context.newPage()
      return await work({ game, page, told, size })
    } catch (error) {
      throw error instanceof Absent ? error : new Error(game.explain(error))
    } finally {
      await told?.release()
      await game.close()
    }
  }

  // Photographs the screen and measures it. `rules` adds what only this state must meet.
  const look = async ({ game, page, told, size }, state, { part = '', waiting = false, rules = async () => [] } = {}) => {
    const frame = await gameFrame(page, target.hosted)
    if (!waiting) {
      const until = Date.now() + STUCK_MS
      while ((await stuck(frame)) && Date.now() < until) await page.waitForTimeout(500)
    }
    const boot = await bootState(frame)
    const cover = await coverOf(frame)
    const file = `${size.width}x${size.height}-outside-${`${state} ${part}`.trim().toLowerCase().replace(/[^a-z]+/g, '-')}.png`
    await page.screenshot({ path: join(out, file) })
    if (process.env.DBG) (await import('node:fs')).writeFileSync(join(out, file + '.html'), await frame.content())
    const names = told.names.size ? [...told.names] : [(await frame.title()).trim().split(/\s+[|\u2013\u2014-]\s+/).sort((a, b) => b.length - a.length)[0]]
    const screen = await read(frame, names)
    const findings = await frame.evaluate(measure, { step: 'outside', finished: false, strictScroll: Boolean(options['strict-scroll']), cover })
    if (target.hosted) findings.push(...(await hostCover(page, frame)))
    const { faults, unsure } = await unreadable({ page, frame, scratch, cover })
    const where = `${state}${part ? `, ${part}` : ''}`
    for (const { kind, name, is, needs, under } of faults) {
      if (under) {
        // The loading screen and the privacy notice both come from Gamestage, so no game can part them.
        findings.push({ check: 'covered', what: `${where}: ${name} is hidden under ${under === 'the privacy notice' ? under : `"${under}"`}`, ...(under === 'the privacy notice' ? { cause: 'gamestage' } : {}) })
        continue
      }
      const what = kind === 'progress' ? 'the progress bar cannot be seen' : kind === 'control' ? `the "${name}" control cannot be seen` : `"${name}" cannot be read`
      findings.push({ check: 'contrast', what: `${where}: ${what}: its contrast with what is behind it is ${is} to 1 and needs ${needs}` })
    }
    if (names[0] && !screen.named && screen.unnamed && state !== 'Failed load') byEye.push({ what: `${size.width}x${size.height} ${where}`, why: `The game's name, "${names[0]}", is not in the words. A picture may show it.` })
    if (unsure.length) byEye.push({ what: `${size.width}x${size.height} ${where}`, why: `The contrast of ${unsure.slice(0, 3).map((text) => `"${text}"`).join(', ')} depends on a shadow or an outline.` })
    if (!waiting && (await stuck(frame))) findings.push({ check: 'never-loads', what: `${where}: a loading bar is still going after ${STUCK_MS / 1000} seconds, with nothing to press` })
    findings.push(...(await rules({ frame, screen, names, where, boot })))
    const doubt = game.whyNotJudged()
    report.push({ size: `${size.width}x${size.height}`, scenario: 'outside play', step: where, file, findings, doubt })
    states.push({ state, ...(part ? { part } : {}), size: `${size.width}x${size.height}`, seen: 'picture', file })
    return screen
  }

  const loading = async (size) => {
    let took = false
    for (const hold of ['engine', 'all']) {
      took = await visit(size, { hold }, async (at) => {
        await openPage(at.page, target.entry, { waitUntil: 'commit' })
        const frame = await gameFrame(at.page, target.hosted)
        const until = Date.now() + 8000
        while (!(await bootState(frame))?.shown && Date.now() < until) await at.page.waitForTimeout(100)
        // Its pictures may arrive up to 2.5 seconds after its name.
        await at.page.waitForTimeout(3000)
        const boot = await bootState(frame)
        if (hold === 'engine' && boot?.state !== 'loading') return false
        if (!boot && !at.told.asks) throw new Absent('The page asks for nothing after it opens, so it has nothing to load.')
        await look(at, 'Loading', { waiting: true, rules: async ({ screen, names, where }) => (noName(screen, names) ? [{ check: 'no-name', what: `${where}: the game's name, "${names[0]}", is not on the loading screen` }] : []) })
        return true
      })
      if (took) return
    }
  }

  const between = (state, gap) => (size) => visit(size, { gap }, async (at) => {
    if (kinds.has('arcade')) throw new Absent('A player can start an arcade game at any time, so it has no rounds.')
    if (!kinds.size) throw new Error('The page never asked Gamestage for a round, so this check cannot take it away. Look at this screen by hand.')
    if (gap === 'empty' && !kinds.has('quiz')) throw new Absent('Only a quiz can open with no questions in it.')
    await openPage(at.page, target.entry)
    await arrive(at.page, target)
    await look(at, state, {
      rules: async ({ frame, screen, names, where }) => {
        const found = []
        if (noName(screen, names)) found.push({ check: 'no-name', what: `${where}: the game's name, "${names[0]}", is nowhere on the screen` })
        for (const line of screen.lines) {
          const when = emptyPromise(line, at.told.times)
          if (when) found.push({ check: 'empty-promise', what: `${where}: "${line.slice(0, 80)}" promises play "${when}", and nothing the page was told says a round will open then` })
        }
        const start = screen.controls.find(offersStart)
        if (start) {
          await frame.locator(CONTROLS).nth(start.index).click({ timeout: 3000 }).catch(() => {})
          await at.page.waitForTimeout(2500)
          const after = await read(await gameFrame(at.page, target.hosted), names).catch(() => null)
          const then = !after || after.text === screen.text ? 'pressing it does nothing' : `pressing it leads to "${after.lines.find((line) => !screen.lines.includes(line))?.slice(0, 60) ?? after.lines[0]}"`
          found.push({ check: 'dead-start', what: `${where}: "${start.name}" can be pressed while no round is open, and ${then}` })
        }
        return found
      },
    })
  })

  const slow = (size) => visit(size, { lateMs: LATE_MS }, async (at) => {
    await openPage(at.page, target.entry, { waitUntil: 'commit' })
    await at.page.waitForTimeout(SLOW_LOOK_MS)
    if (!at.told.asks) throw new Absent('The page asks for nothing after it opens, so a slow connection only delays the page.')
    const waiting = await look(at, 'Slow connection', { part: 'after 8 seconds', waiting: true })
    const frame = await arrive(at.page, target, { atMostMs: 45_000, stillMs: LATE_MS * 2 })
    const then = await read(frame)
    if (then.text !== waiting.text) await look(at, 'Slow connection', { part: 'once loaded' })
  })

  const failed = (size) => {
    const how = { fail: true }
    return visit(size, how, async (at) => {
      await openPage(at.page, target.entry)
      await arrive(at.page, target)
      if (!at.told.asks) throw new Absent('The page asks for nothing after it opens, so nothing it needs can fail.')
      const screen = await look(at, 'Failed load', { rules: async ({ screen: { controls }, where }) => (controls.some(offersRetry) ? [] : [{ check: 'no-retry', what: `${where}: nothing on the screen offers to try again` }]) })
      const retry = screen.controls.find(offersRetry)
      if (!retry) return
      how.fail = false
      await (await gameFrame(at.page, target.hosted)).locator(CONTROLS).nth(retry.index).click({ timeout: 3000 }).catch(() => {})
      await at.page.waitForTimeout(1000)
      await arrive(at.page, target)
      await look(at, 'Failed load', { part: `after "${retry.name}"`, rules: async ({ screen: after, where }) => (after.text === screen.text ? [{ check: 'no-retry', what: `${where}: the connection is back and the same screen is still there` }] : []) })
    })
  }

  // One play, then a fresh load of the page at each size. `check` says whether the page now stands where it should.
  const again = (state, play, check = () => {}) => () => visit(sizes[0], {}, async (at) => {
    await openPage(at.page, target.entry)
    const frame = await arrive(at.page, target)
    await play({ ...at, frame })
    for (const size of sizes) {
      await at.page.setViewportSize({ width: size.width, height: size.height })
      at.told.played = false
      await at.page.reload()
      await arrive(at.page, target)
      check(at)
      await look({ ...at, size }, state)
    }
  })
  // Runs a play script's steps, as far as the first choice the server was sent when `untilChoice` is set.
  const steps = async ({ game, page, frame, told }, list, untilChoice = false) => {
    for (const step of list) {
      const why = game.whyNotPlayed()
      if (why) throw new Error(why)
      const none = Object.assign(async () => {}, { peek: async () => {} })
      await step.run({ page, frame, context: game.context, answer: options.answer, folder: options.folder, look: none }).catch((error) => {
        throw new Error(`The play script stopped at "${step.name}": ${error.message.split('\n')[0]}`)
      })
      await page.waitForTimeout(step.settleMs ?? 600)
      if (untilChoice && told.chose) return
    }
    if (untilChoice && !told.plays) throw new Error('The play script sent no play, so there was no middle to reload in.')
  }
  const play = scenarios.find(({ name }) => name === 'play')
  const reload = again('Reload in the middle of a play', async (at) => {
    if (play) return steps(at, play.steps, true)
    if (!(await begin(at))) throw new Error('Nothing on the first screen starts a play, so give --moves.')
  })
  const played = async () => {
    if (kinds.has('arcade')) throw new Absent('An arcade game can be played as often as a player likes.')
    if (!kinds.size) throw new Error('The page never asked Gamestage for a round, so there is no telling when it has been played.')
    const ends = ['finish', ...(options.answer ? ['win'] : []), 'loss', 'win'].flatMap((name) => scenarios.filter((scenario) => scenario.name === name))
    // What comes after the end, such as the leaderboard, is not part of getting there.
    const scripted = [...new Set(ends)].map(({ steps: all }) => (at) => steps(at, all.slice(0, all.findLastIndex(({ name }) => /^(finish|saved)$/.test(name)) + 1 || undefined)))
    const byItself = async (at) => {
      const no = at.game.whyNotPlayed()
      if (no) throw new Error(no)
      if (!(await finish(at))) throw new Error('No play could be finished. Give --moves that reach an end.')
    }
    const counted = ({ told }) => {
      if (!told.played) throw new Error('A play was finished, and the server does not say today is played. It may have been a practice.')
    }
    let why
    for (const way of [...scripted, byItself]) {
      try {
        return await again('Already played today', way, counted)()
      } catch (error) {
        // The first reason is the plainest: later ways are tried only because it failed.
        why ??= error
      }
    }
    throw why
  }
  const returning = (size) => visit(size, {}, async (at) => {
    await openPage(at.page, target.entry)
    await arrive(at.page, target)
    await at.page.close()
    // The kind of round it plays, read from an ordinary visit. The page's own word for its format settles an arcade game.
    const page = await at.game.context.newPage()
    await openPage(page, target.entry)
    const frame = await arrive(page, target)
    if ((await frame.evaluate(() => window.GAMESTAGE_FORMAT).catch(() => null)) === 'arcade') at.told.kinds.add('arcade')
    kinds = new Set([...kinds, ...at.told.kinds])
    await look({ ...at, page }, 'Return visit')
  })

  const run = async (state, all, work) => {
    try {
      await work()
    } catch (error) {
      const why = error.message.split('\n')[0]
      for (const { width, height } of all) {
        const size = `${width}x${height}`
        if (!states.some((each) => each.state === state && each.size === size)) states.push({ state, size, seen: error instanceof Absent ? 'absent' : 'not seen', why })
      }
    }
    save(soFar())
  }
  try {
    // First, because it says what kind of round the game has.
    await run('Return visit', [sizes[0]], () => returning(sizes[0]))
    const jobs = [
      () => run('Already played today', sizes, played),
      () => run('Reload in the middle of a play', sizes, reload),
      ...sizes.flatMap((size, i) => [
        ['Loading', loading], ['No round open', between('No round open', 'no round')], ['Round open with nothing in it', between('Round open with nothing in it', 'empty')],
        ['Slow connection', slow], ['Failed load', failed], ...(i ? [['Return visit', returning]] : []),
      ].map(([state, make]) => () => run(state, [size], () => make(size)))),
    ]
    await Promise.all(Array.from({ length: AT_ONCE }, async () => {
      for (let job = jobs.shift(); job; job = jobs.shift()) await job()
    }))
    states.sort((a, b) => STATES.indexOf(a.state) - STATES.indexOf(b.state))
    for (const { width, height } of sizes) {
      const size = `${width}x${height}`
      const mine = states.filter((each) => each.size === size && each.file)
      if (!mine.length) continue
      const [wide, across] = width < 768 ? [390, 5] : [640, 3]
      await scratch.setViewportSize({ width: (wide + 16) * Math.min(across, mine.length) + 16, height: 800 })
      await scratch.setContent('<body style="margin:8px;display:flex;flex-wrap:wrap;background:#777;font:600 18px sans-serif;color:#fff"></body>')
      await scratch.evaluate(async ({ pictures, wide }) => {
        for (const { name, png } of pictures) {
          const image = Object.assign(new Image(), { src: `data:image/png;base64,${png}`, width: wide })
          const figure = Object.assign(document.createElement('figure'), { textContent: name, style: `margin:8px;width:${wide}px` })
          figure.append(image)
          document.body.append(figure)
          await image.decode()
        }
      }, { wide, pictures: mine.map(({ state, part, file }) => ({ name: part ? `${state}, ${part}` : state, png: readFileSync(join(out, file)).toString('base64') })) })
      const file = `${size}-outside-all.png`
      await scratch.screenshot({ path: join(out, file), fullPage: true })
      sheets.push({ size, file })
    }
  } finally {
    await scratch.context().close().catch(() => {})
  }
  return soFar()
}

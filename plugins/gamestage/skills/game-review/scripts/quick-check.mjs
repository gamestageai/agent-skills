#!/usr/bin/env node
// The quick check: measures a game's screens for faults a person would see.
//
//   node quick-check.mjs --url https://example.com/my-game/ --moves word_guess --answer PLANET
//   node quick-check.mjs --folder ./my-game/dist
//   node quick-check.mjs --url https://example.com/my-game/ --strict-scroll --reduced-motion
//
// It opens the game at three phone sizes and a short desktop window, plays it with
// the chosen moves, and measures every screen: controls on top of each other or
// under the host's chrome, text cut off, hidden or below 12px, a sideways scroll, a
// part that jumps from one screen to the next, a main button or answers that move, WCAG 2.2 A and AA faults, a finish
// with nothing to press. No model is called. Without --moves, a Gamestage
// start screen is passed with Play, and the game is looked at once with the consent
// card still open, then measured after the card is refused.
//
// A fault on a screen that this check may have affected, by blocking a request the
// game made, is listed as unsure and not as a finding.
//
// Writes quick-check.json, quick-check.md and one PNG a step. Exits 1 when it
// found something, 2 when it found nothing but could not check everything, and 0
// when it checked everything and found nothing.
//
// With --moves it then starts the capture in the background, at one size, so G7
// and G8 always have recordings to be scored from. --no-capture stops it.
//
// Then it makes each screen outside play happen, and measures it too: loading, no round
// open, already played, a slow or failed connection, a reload and a return visit
// (lib/states.mjs). --no-states leaves them out.
//
// Every play is a test player's, or it does not happen (lib/test-player.mjs).
//
// Playwright comes from the global install. To use another copy, set PLAYWRIGHT to
// the path of a Playwright package. GAME_REVIEW_CHROME names the browser to start,
// and GAME_REVIEW_PROXY a proxy for everything it loads (lib/playwright.mjs). The
// accessibility rules need axe-core, from the global install or the folder AXE names;
// without it they are listed as not checked.

import { spawn } from 'node:child_process'
import { openSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { axeSource, checkAccessibility } from './lib/accessibility.mjs'
import { controls, fixtures, moved, runningClock, shifted } from './lib/between.mjs'
import { checkLoaded, closeBrowser, gameFrame, openContext, openPage } from './lib/browser.mjs'
import { isStarted, runCommand } from './lib/command.mjs'
import { sortFindings, statesNotSeen, toMarkdown, withoutRepeats } from './lib/findings.mjs'
import { layout } from './lib/layout.mjs'
import { hostCover, measure, showRing } from './lib/measure.mjs'
import { MOVES_FOLDER, loadMoves } from './lib/moves.mjs'
import { SHARED_USAGE, parseOptions, parseSizes } from './lib/options.mjs'
import { newOutputFolder } from './lib/output.mjs'
import { plainText } from './lib/plain-text.mjs'
import { launchBrowser } from './lib/playwright.mjs'
import { waitForFirstScreen } from './lib/settle.mjs'
import { firstVisit, pastStart, rejectButton } from './lib/start.mjs'
import { outsidePlay } from './lib/states.mjs'
import { openTarget } from './lib/target.mjs'

const DEFAULT_WIDTHS = '360x640,375x667,430x932,1280x700'
// Half the cores, so one size being measured does not slow another.
const SIZES_AT_ONCE = Math.max(1, Math.min(5, Math.floor(availableParallelism() / 2)))
const USAGE = `Usage: node quick-check.mjs (--url <url> | --folder <dir>) [options]
${SHARED_USAGE}
  --logo <text>          part of the logo's file name; checks the first screen shows it
  --widths 360x640,...   screen sizes (default: ${DEFAULT_WIDTHS})
  --strict-scroll        a control the page must scroll to reach is a finding;
                         only a footer or a list scrolling inside the screen may hide one
  --reduced-motion       measure with reduced motion on, so a screen is not caught mid-animation
  --no-states            leave out the screens outside play: loading, no round open,
                         a failed connection and the rest
  --no-capture           with --moves, do not start the capture afterwards`

const FIRST_SCREEN = { name: 'first', steps: [] }

// Part-way through a guess, an open list is meant to cover what is under it, and
// measuring calls that a fault. So with a win or a loss to reach, leave `play` out.
function scenariosToRun(scenarios) {
  const ends = scenarios.some(({ name }) => name === 'win' || name === 'loss')
  return scenarios.filter(({ name }) => !ends || name !== 'play')
}

// Opens the game afresh, measures the first screen, then measures after each step.
async function checkScenario({ browser, target, size, scenario, options, out, axe }) {
  const { width, height } = size
  const name = `${width}x${height}`
  const report = []
  const notChecked = []
  const byEye = []
  const phone = width < 768
  const game = await openContext(browser, target, { viewport: size, deviceScaleFactor: 2, isMobile: phone, hasTouch: phone, ...(options['reduced-motion'] ? { reducedMotion: 'reduce' } : {}) })
  const skip = (step, why) => notChecked.push({ what: `${name} ${scenario.name}/${step}`, why })
  try {
    const page = await game.context.newPage()
    let frame
    let stood = null // where the fixtures were on the screen before
    let held = null // the main button and the answers on the screen before
    const seen = {}
    const peeked = [] // found between two looks, said with the next one
    const places = async (result = false) => {
      const holds = await frame.evaluate(controls)
      const found = shifted(held, holds, seen, { result })
      held = holds
      return found
    }
    const look = async (step) => {
      frame = await gameFrame(page, target.hosted)
      await showRing(page, frame)
      const findings = await frame.evaluate(measure, { step, finished: step === 'finish', logoHint: options.logo, strictScroll: Boolean(options['strict-scroll']) })
      if (target.hosted) findings.push(...(await hostCover(page, frame)))
      if (axe) {
        const { findings: broken, unsure } = await checkAccessibility(frame, axe)
        findings.push(...broken)
        for (const why of unsure) byEye.push({ what: `${name} ${scenario.name}/${step}`, why })
      }
      // Only within a play: a result is a new screen, and so is what comes after it.
      const stands = step === 'finish' || stood === 'over' ? 'over' : await frame.evaluate(fixtures)
      if (stood !== 'over' && stands !== 'over') findings.push(...moved(stood, stands))
      stood = stands
      findings.push(...peeked.splice(0), ...(await places(step === 'finish')))
      const file = `${width}-${scenario.name}-${step}.png`
      await page.screenshot({ path: join(out, file) })
      const doubt = game.whyNotJudged()
      if (doubt) skip(step, doubt)
      report.push({ size: name, scenario: scenario.name, step, file, findings, doubt, ...(phone ? { layout: await frame.evaluate(layout) } : {}) })
    }
    // Only where things stand, for the screens a play does not stop to look at.
    look.peek = async () => { peeked.push(...(await places())) }
    try {
      await openPage(page, target.entry)
      // A game that keeps a connection open never goes idle; measure it anyway.
      await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {})
      frame = await gameFrame(page, target.hosted)
      await checkLoaded(frame)
      // With no moves, measure the game rather than a Gamestage start screen drawn over it.
      if (scenario === FIRST_SCREEN) {
        await pastStart(frame, {
          firstVisit: async () => {
            const findings = [...(await frame.evaluate(runningClock)), ...(await frame.evaluate(firstVisit))]
            const file = `${width}-first-visit.png`
            await page.screenshot({ path: join(out, file) })
            report.push({ size: name, scenario: scenario.name, step: 'first visit', file, findings })
          },
        })
        frame = await gameFrame(page, target.hosted)
        // Never skipped in silence: the notice is there and nothing looked behind it.
        if (!report.length && (await frame.locator('.gs-consent').filter({ visible: true }).count())) skip('first visit', 'The privacy notice is open and its reject button was not found.')
      } else {
        await rejectButton(frame).click({ timeout: 1000 }).catch(() => {})
      }
      const notReady = await waitForFirstScreen(page, frame)
      if (notReady) skip('first', notReady)
      await look('first')
    } catch (error) {
      skip('first', game.explain(error))
      return { report, notChecked, byEye, stopped: game.stopped() }
    }
    for (const step of scenario.steps) {
      const why = game.whyNotPlayed()
      if (why) {
        notChecked.push({ what: `${name} ${scenario.name}`, why })
        break
      }
      try {
        await step.run({ frame, context: game.context, answer: options.answer, folder: options.folder, look })
        await page.waitForTimeout(step.settleMs ?? 600)
        await look(step.name)
      } catch (error) {
        skip(step.name, game.whyNotJudged() ?? `The step failed: ${error.message.split('\n')[0]}`)
        break
      }
    }
    return { report, notChecked, byEye, stopped: game.stopped() }
  } finally {
    await game.close()
    notChecked.push(...game.blocked())
  }
}

/** Runs the check and writes its files. Returns what quick-check.json holds. */
export async function quickCheck(options, movesFolders = [MOVES_FOLDER]) {
  const sizes = options.sizes ?? parseSizes(DEFAULT_WIDTHS)
  const all = options.moves ? await loadMoves(options.moves, movesFolders, options) : [FIRST_SCREEN]
  const played = scenariosToRun(all)
  // A first visit is looked at whatever is played: the moves start after the privacy notice.
  const scenarios = options.moves ? [FIRST_SCREEN, ...played] : played
  const report = []
  const notChecked = options.moves ? [] : [{ what: 'Play', why: 'No --moves was given, so nothing after the first screen was checked.' }]
  // What axe-core could not decide, such as contrast over a picture. It was checked, so it is not "not checked".
  const byEye = []
  const axe = axeSource(options.folder)
  if (!axe) notChecked.push({ what: 'Accessibility', why: 'axe-core is not installed. Run: npm install -g axe-core' })
  const target = await openTarget(options)
  let out
  let states = null // left out
  const sheets = []
  try {
    out = newOutputFolder(options.out, options.folder)
    const browser = await launchBrowser(options.folder, target)
    try {
      let stopped = null
      const run = async (size, scenario) => {
        const what = `${size.width}x${size.height} ${scenario.name}`
        // After a refused session the first screens can still be seen.
        if (stopped === 'time' || (stopped && scenario !== FIRST_SCREEN)) {
          return { notChecked: [{ what, why: 'Not run: play had already been stopped.' }] }
        }
        try {
          const result = await checkScenario({ browser, target, size, scenario, options, out, axe })
          stopped = result.stopped ?? stopped
          return result
        } catch (error) {
          return { notChecked: [{ what, why: `Not run: ${error.message.split('\n')[0]}` }] }
        }
      }
      // The sizes are played side by side, and reported in the order they were given.
      const results = sizes.map(() => [])
      const waiting = [...sizes.entries()]
      await Promise.all(Array.from({ length: SIZES_AT_ONCE }, async () => {
        for (let next = waiting.shift(); next; next = waiting.shift()) {
          const [i, size] = next
          for (const scenario of scenarios) results[i].push(await run(size, scenario))
        }
      }))
      for (const result of results.flat()) {
        report.push(...(result.report ?? []))
        notChecked.push(...result.notChecked)
        byEye.push(...(result.byEye ?? []))
      }
      if (!options['no-states']) {
        const outside = await outsidePlay({ browser, target, sizes, scenarios: all, options, out })
        report.push(...outside.report)
        byEye.push(...outside.byEye)
        notChecked.push(...statesNotSeen(outside.states))
        states = outside.states
        sheets.push(...outside.sheets)
      }
    } finally {
      await closeBrowser(browser)
    }
  } finally {
    target.close()
  }
  const result = plainText({
    url: options.url ?? options.folder,
    entry: target.entry,
    report,
    ...sortFindings(report),
    notChecked: withoutRepeats(notChecked),
    byEye: withoutRepeats(byEye),
    states,
    sheets,
    leftOut: all.filter((scenario) => !scenarios.includes(scenario)).map(({ name }) => name),
  })
  writeFileSync(join(out, 'quick-check.json'), JSON.stringify(result, null, 2))
  writeFileSync(join(out, 'quick-check.md'), `${toMarkdown(result)}\n`)
  return { ...result, out }
}

/** Starts capture.mjs in the background at one size, writing into <out>/capture. Returns what to tell the reader. */
export function startCapture(options, out) {
  const { width, height } = options.sizes?.[0] ?? { width: 390, height: 844 }
  const folder = join(out, 'capture')
  const args = [fileURLToPath(new URL('./capture.mjs', import.meta.url)), '--out', folder, '--moves', options.moves, '--widths', `${width}x${height}`]
  for (const key of ['url', 'folder', 'host', 'answer']) if (options[key]) args.push(`--${key}`, options[key])
  for (const pair of options.hostQuery ?? []) args.push('--host-query', pair)
  const log = openSync(join(out, 'capture.log'), 'w')
  spawn(process.execPath, args, { detached: true, stdio: ['ignore', log, log] }).unref()
  // manifest.json is rewritten after every part, so only the log's last line says it has finished.
  return `Capture started at ${width}x${height}, for G7 and G8, writing to ${folder}. It takes about 8 minutes. It has finished when ${join(out, 'capture.log')} says "captures written". Do not write the report before then.`
}

/** Runs the command. Returns its exit code. */
export const main = (argv, movesFolders) =>
  runCommand(async () => {
    const options = parseOptions(argv, { logo: { type: 'string' }, 'no-capture': { type: 'boolean' }, 'no-states': { type: 'boolean' }, 'strict-scroll': { type: 'boolean' }, 'reduced-motion': { type: 'boolean' } })
    if (options.help) {
      console.log(USAGE)
      return 0
    }
    const result = await quickCheck(options, movesFolders)
    console.log(`${toMarkdown(result)}\n\nWritten to ${result.out}`)
    if (options.moves && !options['no-capture']) console.log(`\n${startCapture(options, result.out)}`)
    if (result.findings.length) return 1
    return result.notChecked.length ? 2 : 0
  })

if (isStarted(import.meta.url)) process.exitCode = await main(process.argv.slice(2))

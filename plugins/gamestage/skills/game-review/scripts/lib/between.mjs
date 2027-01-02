// What the quick check measures between two looks at a game: a fixture that moved,
// and a clock running behind the privacy notice. No model is called.

/** How far a fixture may move before a player sees the screen jump. */
export const MOVE_PX = 8

// Runs in the page. The parts a player expects to hold still through a play: the
// row of steps, the score line and the progress bar. Read with everything scrolled to the
// top and then put back, so a page that scrolled, or a bar that sticks, is not a jump.
export function fixtures(onScreen) {
  const found = {}
  const seen = {}
  const parts = [...document.querySelectorAll('[data-gs-component="segments"], [data-gs-component="hud"], [data-gs-component="progress-bar"], [role="progressbar"]')]
  const progress = '[role="progressbar"], progress, .progress, #progress'
  const score = '.score, #score'
  const headers = new Set()
  if (onScreen) {
    // A player's scroll to reach the button precedes the measurement.
    onScreen.scrollIntoView?.({ block: 'nearest', behavior: 'instant' })
    const add = (el) => {
      if (!parts.some((p) => p.contains(el))) parts.push(el)
    }
    for (const el of document.querySelectorAll(`${progress}, ${score}, .question-number`)) add(el)
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (!/^(?:(?:question|q)(?:\b|\d)|score\b)/i.test(n.data.trim())) continue
      const el = n.parentElement
      if (/^score\b/i.test(n.data.trim())) { add(el); continue }
      if (!/^(?:question|q)\s*\d+/i.test(el.textContent.trim())) continue
      add(el)
      // The marks above a question number can leave the screen while the words still fit.
      const label = el.getBoundingClientRect()
      if (!label.height || label.top > innerHeight / 3) continue
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const r = p.getBoundingClientRect()
        if (r.height > innerHeight / 4) break
        if (p.childElementCount < 2 || r.top >= label.top) continue
        headers.add(p)
        add(p)
        break
      }
    }
  }
  const scrollers = new Set()
  if (!onScreen) {
    scrollers.add(document.scrollingElement ?? document.documentElement)
    for (const el of parts) for (let p = el.parentElement; p; p = p.parentElement) scrollers.add(p)
  }
  const before = [...scrollers].filter((el) => el.scrollTop).map((el) => [el, el.scrollTop])
  for (const [el] of before) el.scrollTo({ top: 0, behavior: 'instant' })
  for (const el of parts) {
    const r = el.getBoundingClientRect()
    if (r.width < 2 || r.height < 2 || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || el.closest('.gs-boot, .gs-consent')) continue
    const label = el.matches(score) || /^score/i.test(el.textContent.trim()) ? 'score' : 'question number'
    const kind = el.dataset.gsComponent ?? (el.matches(progress) ? 'progress-bar' : headers.has(el) ? 'question header' : label)
    seen[kind] = (seen[kind] ?? 0) + 1
    const name = seen[kind] > 1 ? `${kind} ${seen[kind]}` : kind
    if (!onScreen) {
      found[name] = Math.round(r.top)
      continue
    }
    let top = 0, bottom = innerHeight
    for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
      if (getComputedStyle(p).overflowY === 'visible') continue
      const edge = p.getBoundingClientRect().top + p.clientTop
      top = Math.max(top, edge)
      bottom = Math.min(bottom, edge + p.clientHeight)
    }
    const visible = Math.max(0, Math.min(bottom, r.bottom) - Math.max(top, r.top))
    found[name] = { top: Math.round(r.top), height: Math.round(r.height), visible: Math.round(visible), whole: visible >= r.height - 0.5 && r.left >= 0 && r.right <= innerWidth }
  }
  for (const [el, top] of before) el.scrollTo({ top, behavior: 'instant' })
  return found
}

const CALLED = { segments: 'row of steps', hud: 'score line', 'progress-bar': 'progress bar' }
const called = (name) => name.replace(/^[a-z-]+/, (kind) => CALLED[kind] ?? kind)

/** The fixtures on both screens that are not where they were: [{ check, what }]. */
export function moved(before, after) {
  if (!before || !after) return []
  return Object.keys(before)
    .filter((name) => name in after && Math.abs(after[name] - before[name]) > MOVE_PX)
    .map((name) => ({ check: 'moved', what: `the ${called(name)} jumps ${Math.abs(after[name] - before[name])}px ${after[name] < before[name] ? 'up' : 'down'} from the screen before, so the player loses their place` }))
}

/** How far the answers may move: less than a line of text, because a question's own length varies. */
export const LINE_PX = 24

// Runs in the page. The main button, when the screen has exactly one filled button, and the
// answers. `top` is the place on the page, whatever is scrolled; `y` and `bottom` are the place on the glass,
// where a thumb is. `words` maps every line of text on the screen to its place, to find an answer once it is marked.
export function controls() {
  const shown = (el) => el.getBoundingClientRect().height > 1 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !el.closest('.gs-boot, .gs-consent, dialog')
  const place = (el) => {
    const r = el.getBoundingClientRect()
    let scrolled = 0
    for (let p = el; p; p = p.parentElement) {
      if (/fixed|sticky/.test(getComputedStyle(p).position)) return { top: Math.round(r.top + scrolled), y: r.top, bottom: r.bottom, x: r.left, right: r.right }
      if (p !== el) scrolled += p.scrollTop
    }
    return { top: Math.round(r.top + scrolled), y: r.top, bottom: r.bottom, x: r.left, right: r.right }
  }
  const answers = [...document.querySelectorAll('[data-gs-choice]')].filter(shown)
  const filled = [...document.querySelectorAll('[data-gs-component="button"]')].filter((el) => shown(el) && !el.matches('[data-gs-choice]') && !/^(transparent|rgba\(.*, 0\))$/.test(getComputedStyle(el).backgroundColor))
  const main = filled.length === 1 ? filled[0] : null
  const words = {}
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const said = n.data.trim()
    if (said.length > 3 && !(said in words) && n.parentElement && shown(n.parentElement)) words[said] = place(n.parentElement).top
  }
  return {
    height: innerHeight,
    main: main && { ...place(main), said: main.textContent.trim().slice(0, 40), radius: getComputedStyle(main).borderRadius },
    answers: answers.map((el) => ({ ...place(el), said: Object.keys(words).filter((w) => el.textContent.includes(w)).sort((a, b) => b.length - a.length)[0] ?? '' })),
    words,
  }
}

/**
 * What moved under the player's thumb. `last` is what `controls` said on the screen before, and `seen` what this play has
 * shown so far: { begun, main, start, marked, sunk }, changed here, so a button is compared with the last one there was and not only with the
 * screen before. A screen without the button does not excuse moving it. No button is remembered before the first answers: a start
 * screen's belongs to that layout, so a game that never shows Gamestage answers is not judged on its button.
 */
export function shifted(last, now, seen, { result = false } = {}) {
  const found = []
  const by = (a, b) => `${Math.abs(Math.round(a - b))}px ${b < a ? 'up' : 'down'}`
  seen.begun ||= now.answers.length > 0
  // The way on from a marked answer, below the edge of the glass: a scroll after every question. Read before anything scrolls to it.
  if (!result && now.main && last?.answers.length && !seen.sunk && now.main.bottom - now.height > MOVE_PX) {
    seen.sunk = true // one layout, so said once a play
    found.push({ check: 'button-below-screen', what: `"${now.main.said}" is ${Math.round(now.main.bottom - now.height)}px below the bottom of the screen once an answer is marked: keep the main button in sight, so nobody scrolls to go on` })
  }
  if (now.main && seen.begun) {
    if (seen.main && Math.abs(seen.main.top - now.main.top) > MOVE_PX) found.push({ check: 'button-moved', what: `the main button jumps ${by(seen.main.top, now.main.top)} between "${seen.main.said}" and "${now.main.said}": keep it in one place on every screen` })
    if (seen.main && seen.main.radius !== now.main.radius) found.push({ check: 'button-changed', what: `the main button changes shape between "${seen.main.said}" and "${now.main.said}": use one button on every screen` })
    seen.main = now.main
  }
  if (now.answers.length) {
    const start = Math.min(...now.answers.map((a) => a.top))
    if (seen.start !== undefined && Math.abs(seen.start - start) > LINE_PX) found.push({ check: 'answers-moved', what: `the answers start ${by(seen.start, start)} from where they started before: keep room for the longest question, so they start in one place` })
    seen.start = start
  }
  // Every answer is still on the screen: the question is marked, or the next one has the same answers. Either way each keeps its place.
  // A result may list the answers again, in places of its own.
  if (!result && last?.answers.length && !seen.marked && last.answers.every((a) => a.said in now.words)) {
    const jumps = last.answers.filter((a) => Math.abs(now.words[a.said] - (last.words[a.said] ?? now.words[a.said])) > LINE_PX)
    seen.marked = jumps.length > 0 // one layout, so said once a play
    if (jumps.length) found.push({ check: 'answers-moved', what: `"${jumps[0].said.slice(0, 40)}" moves ${by(last.words[jumps[0].said], now.words[jumps[0].said])} from the screen before: keep each answer in one place, marked or not` })
  }
  return found
}

// Runs in the page, while the privacy notice is still open. A clock is any text that
// is only a number of seconds, or minutes and seconds, and is lower a moment later.
export async function runningClock() {
  const seconds = (text) => {
    const m = /^(?:(\d{1,2}):)?(\d{1,3})\s*s?$/.exec(text.trim())
    return m ? Number(m[1] ?? 0) * 60 + Number(m[2]) : null
  }
  const read = () => new Map([...document.querySelectorAll('body *')].filter((el) => !el.children.length && el.checkVisibility() && !el.closest('.gs-consent, .gs-boot')).map((el) => [el, seconds(el.textContent)]).filter(([, n]) => n !== null))
  const before = read()
  await new Promise((done) => setTimeout(done, 2200))
  const after = read()
  const clock = [...before].find(([el, n]) => after.has(el) && after.get(el) < n && n - after.get(el) <= 4)
  return clock ? [{ check: 'clock-behind-notice', what: `a clock runs while the privacy notice is still open (${clock[1]} to ${after.get(clock[0])} seconds), so a new player loses time to it` }] : []
}

// A later step may be the first to show the picture at its proper height.
export function squeezed(samples) {
  const tallest = new Map()
  for (const { pictures } of samples) for (const p of pictures) {
    tallest.set(p.key, Math.max(tallest.get(p.key) ?? 0, p.height))
  }
  for (const { pictures, step, findings } of samples) for (const p of pictures) {
    const full = tallest.get(p.key)
    if (p.height * 3 >= full && !(p.height < 24 && p.width > 120 && !p.ownShape)) continue
    const then = full > p.height ? ` and reaches ${Math.round(full)}px in the same play` : ` for a width of ${Math.round(p.width)}px`
    findings.push({ check: 'squeezed-picture', step, what: `"${p.name}" is only ${Math.round(p.height)}px high${then}`, el: p.el })
  }
}

export function pageMoved(before, after) {
  for (const [name, part] of Object.entries(before)) {
    const now = after[name]
    if (part.whole && now && !now.whole && now.top < part.top) {
      return [{ check: 'page-moved', what: `the ${called(name)} moves ${part.top - now.top}px up when the answer is marked, leaving ${now.visible}px of ${now.height}px in sight` }]
    }
  }
  return []
}

// A second locator click would wait for a disabled answer to become pressable.
export async function doubleTap(page, frame, button, phone) {
  const box = await button.boundingBox()
  if (!box) return null
  const point = await button.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const x = r.left + r.width / 2, y = r.top + r.height / 2
    return el.contains(document.elementFromPoint(x, y)) && { x, y, said: el.innerText.trim() }
  })
  if (!point) return null
  const x = box.x + box.width / 2, y = box.y + box.height / 2
  const tap = () => phone ? page.touchscreen.tap(x, y) : page.mouse.click(x, y)
  const choice = ({ x, y, index, said: expected }) => {
    const selector = '[data-gs-choice], [role="radio"], button[aria-pressed], input[type="radio"]'
    const answers = [...document.querySelectorAll(selector)]
    // Marking the answer may move it away from the tap.
    const el = index === undefined ? document.elementFromPoint(x, y)?.closest(selector) : answers[index]
    if (!el) return null
    const picked = el.matches(':checked, [aria-checked="true"], [aria-pressed="true"], [aria-selected="true"], [data-selected="true"], [data-state="selected"], .selected, .picked')
    const said = (el.innerText || el.getAttribute('aria-label') || el.value || el.dataset.gsChoice || '').trim().slice(0, 40)
    if (index !== undefined) return picked && said === expected
    return { index: answers.indexOf(el), picked, said }
  }
  const started = Date.now()
  await tap()
  await page.waitForTimeout(120)
  const before = await frame.evaluate(choice, point)
  if (!before || before.picked || Date.now() - started > 350) return []
  await tap()
  const picked = await frame.waitForFunction(choice, before, { timeout: 200 }).then(() => true, () => false)
  if (!picked) return []
  return [{ check: 'answer-under-button', what: `a double tap on "${point.said}" picks the answer "${before.said}"` }]
}

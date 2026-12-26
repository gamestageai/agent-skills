// What the quick check measures between two looks at a game: a fixture that moved,
// and a clock running behind the privacy notice. No model is called.

/** How far a fixture may move before a player sees the screen jump. */
export const MOVE_PX = 8

// Runs in the page. The parts a player expects to hold still through a play: the
// row of steps, the score line and the progress bar. Read with everything scrolled to the
// top and then put back, so a page that scrolled, or a bar that sticks, is not a jump.
export function fixtures() {
  const found = {}
  const seen = {}
  const parts = [...document.querySelectorAll('[data-gs-component="segments"], [data-gs-component="hud"], [data-gs-component="progress-bar"], [role="progressbar"]')]
  const scrollers = new Set([document.scrollingElement ?? document.documentElement])
  for (const el of parts) for (let p = el.parentElement; p; p = p.parentElement) scrollers.add(p)
  const before = [...scrollers].filter((el) => el.scrollTop).map((el) => [el, el.scrollTop])
  for (const [el] of before) el.scrollTo({ top: 0, behavior: 'instant' })
  for (const el of parts) {
    const r = el.getBoundingClientRect()
    if (r.width < 2 || r.height < 2 || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || el.closest('.gs-boot, .gs-consent')) continue
    const kind = el.dataset.gsComponent ?? 'progress-bar'
    seen[kind] = (seen[kind] ?? 0) + 1
    found[seen[kind] > 1 ? `${kind} ${seen[kind]}` : kind] = Math.round(r.top)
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

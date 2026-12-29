// Waits for a game's first screen, so a splash is never measured in its place.

const AT_LEAST_MS = 2500
const AT_MOST_MS = 10_000
const STILL_MS = 600
const LOOK_EVERY_MS = 150

// Runs in the page. Returns what covers the controls, and where the controls are.
// A splash is a layer over the whole screen with no control in it, on top of a control.
// Buttons can stand still under one for seconds, so stillness alone proves nothing.
export function screenNow() {
  const shown = (element) => {
    const r = element.getBoundingClientRect()
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && element.checkVisibility({ opacityProperty: true, visibilityProperty: true })
  }
  const CONTROL = 'button, a[href], input, select, textarea, [role="button"], [role="combobox"], [role="radio"]'
  const controls = [...document.querySelectorAll(CONTROL)].filter(shown)
  const coversScreen = (element) => {
    const r = element.getBoundingClientRect()
    return r.left <= 1 && r.top <= 1 && r.right >= innerWidth - 1 && r.bottom >= innerHeight - 1
  }
  const covered = controls.some((control) => {
    const r = control.getBoundingClientRect()
    const x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2))
    const y = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2))
    for (let e = document.elementFromPoint(x, y); e && !e.contains(control) && !control.contains(e); e = e.parentElement) {
      if (coversScreen(e) && !e.querySelector(CONTROL)) return true
    }
    return false
  })
  // Gamestage's loading screen lets taps through as it fades, so a hit test misses it. One with a button of its own is the screen.
  const boot = document.querySelector('.gs-boot')
  const fading = Boolean(boot) && shown(boot) && !controls.some((control) => boot.contains(control))
  const places = controls.map((control) => {
    const r = control.getBoundingClientRect()
    return `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)},${Math.round(r.height)}`
  })
  return { covered: covered || fading, places: places.join(' ') }
}

/**
 * Waits until no splash is over the controls and they have stopped moving. Returns
 * null, or why the screen was not ready after ten seconds.
 * shortcut: a splash shown before the game has any control counts as the first screen
 * after ten seconds, because nothing tells it from a game drawn on a canvas.
 */
export async function waitForFirstScreen(page, frame) {
  const openedAt = Date.now()
  let last = null
  let stillSince = openedAt
  for (;;) {
    // A page that is moving on to another address has no screen to look at yet.
    const now = await frame.evaluate(screenNow).catch(() => null)
    if (!now || now.places !== last) stillSince = Date.now()
    last = now?.places ?? null
    const waited = Date.now() - openedAt
    const still = Date.now() - stillSince >= STILL_MS
    if (waited >= AT_LEAST_MS && now?.places && !now.covered && still) return null
    if (waited >= AT_MOST_MS) {
      if (now?.covered) return 'Something still covered the whole screen after 10 seconds, so it was measured like that.'
      return still ? null : 'The controls were still moving after 10 seconds, so the screen was measured like that.'
    }
    await page.waitForTimeout(LOOK_EVERY_MS)
  }
}

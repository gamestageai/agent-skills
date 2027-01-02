// Gets the quick check past a Gamestage start screen and into the game, and looks
// at the game once before the consent card is answered.

const PLAY = '.gs-boot__play'

/**
 * The privacy notice's reject button. Found by Gamestage's own class, because a
 * producer writes its words: they changed from "Reject all" to "Reject", and this
 * check skipped every game's first visit without saying so.
 */
export const rejectButton = (frame) => frame.locator('.gs-consent__reject').or(frame.locator('.gs-consent').getByRole('button', { name: /^reject/i })).first()

/**
 * Presses Play on a Gamestage start screen, then refuses the consent card, as a
 * test should. `firstVisit` runs first, with the card still open. Returns false
 * when there was no start screen. Play pulses, so it is pressed without waiting
 * for it to stand still.
 */
export async function pastStart(frame, { waitMs = 3000, firstVisit = null } = {}) {
  const play = frame.locator(PLAY)
  const reject = rejectButton(frame)
  const ready = await play.waitFor({ state: 'visible', timeout: waitMs }).then(() => true, () => false)
  const consent = async (timeout) => {
    if (!firstVisit || !(await reject.waitFor({ state: 'visible', timeout }).then(() => true, () => false))) return
    await frame.waitForTimeout(1000)
    await firstVisit()
  }
  if (!ready) {
    await consent(500)
    if (await reject.isVisible()) await reject.click({ timeout: 1000 }).catch(() => {})
    return false
  }
  await play.click({ force: true, timeout: 5000 })
  await play.waitFor({ state: 'hidden', timeout: 10_000 }).catch(() => {})
  await consent(2000)
  await reject.click({ timeout: 2000 }).catch(() => {})
  await frame.waitForTimeout(1500)
  return true
}

/** A button outside the consent card whose name begins as a Start does, so "How to play" is never one. */
export const namedStart = (frame) => frame.locator('button:not(.gs-consent button)').and(frame.getByRole('button', { name: /^(start|play|begin|go|continue)\b/i })).filter({ visible: true }).first()

/** A game's own way from its opening screen to play: its main button, or else one named so. Gamestage's start screen is passed before this. */
export async function startButton(frame) {
  const main = frame.locator('[data-gs-main]:not(:disabled):not(.gs-consent *)').filter({ visible: true }).first()
  return (await main.count()) ? main : namedStart(frame)
}

// Runs in the page, with the consent notice open. Gamestage's notice is a strip along the foot of the screen with
// Accept and Reject alike. A game that draws its own, or restyles ours, can make one answer the easy one.
export function unequalNotice() {
  const shown = (el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && el.getBoundingClientRect().height > 2
  const buttons = [...document.querySelectorAll('button')].filter(shown)
  const reject = buttons.find((b) => b.matches('.gs-consent__reject') || (b.closest('.gs-consent') && /^reject/i.test(b.innerText.trim())))
  const accept = reject && buttons.find((b) => b.matches('.gs-consent__accept') || (b.closest('.gs-consent') === reject.closest('.gs-consent') && /^accept/i.test(b.innerText.trim())))
  if (!accept) return []
  const look = (el) => { const c = getComputedStyle(el); return [c.backgroundColor, c.backgroundImage, c.color, c.borderTopColor, c.borderTopWidth, c.fontSize, c.fontWeight, Math.round(el.getBoundingClientRect().height)].join() }
  // A game can borrow our buttons' names without the box round them.
  const box = reject.closest('.gs-consent')
  const gap = box ? Math.round(innerHeight - box.getBoundingClientRect().bottom) : 0
  const wrong = [look(accept) !== look(reject) && 'Accept and Reject do not look the same', gap > 1 && `the notice floats ${gap}px above the foot of the screen`].filter(Boolean)
  return wrong.length ? [{ check: 'consent-notice', what: `${wrong.join(', and ')}. Use Gamestage's own privacy notice, and do not draw or restyle one` }] : []
}

// Every other check runs after the consent card is refused, so a card that pushes
// the answers off the screen would never be seen.
// Runs in the page. A question fails when an answer is still covered once scrolled to, or when none of
// its answers shows at all while a button on screen is greyed out: the player has no sign of what is left.
export function firstVisit() {
  const shown = (el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && el.getBoundingClientRect().height > 2
  const card = [...document.querySelectorAll('.gs-consent__card, .gs-consent')].find(shown)
  // A dialog over the whole game has to be answered first, so nothing behind it is lost.
  if (!card || [...document.querySelectorAll('dialog:modal, [aria-modal="true"]')].some(shown)) return []
  // Any button may be an answer, except a game's main action and Gamestage's own.
  const isAnswer = '[role="radio"], input[type="radio"], button:not([data-gs-main])'
  const answers = [...document.querySelectorAll(isAnswer)]
    .map((el) => (el.matches('input') ? el.closest('label') ?? el : el))
    .filter((el) => shown(el) && !card.contains(el) && !el.closest('.gs-consent-footer, .gs-boot') && !el.disabled && el.getAttribute('aria-disabled') !== 'true' && getComputedStyle(el).pointerEvents !== 'none')
  const questions = new Map()
  for (const el of answers) {
    let box = el.parentElement
    while (box && answers.filter((a) => box.contains(a)).length < 2) box = box.parentElement
    if (box) questions.set(box, [...(questions.get(box) ?? []), el])
  }
  // A button on its own, such as How to play, is no question.
  for (const [box, els] of questions) if (els.length < 2) questions.delete(box)
  const at = (el, part) => {
    const r = el.getBoundingClientRect()
    return document.elementFromPoint(r.left + r.width / 2, r.top + r.height * part)
  }
  const words = (el) => (el?.getAttribute('aria-label') || el?.innerText || el?.className || 'the page').toString().trim().replace(/\s+/g, ' ').slice(0, 40)
  const list = (els) => els.slice(0, 4).map((el) => `"${words(el)}"`).join(', ')
  const greyed = [...document.querySelectorAll('button:disabled, button[aria-disabled="true"]')].find((b) => shown(b) && !answers.includes(b) && b.contains(at(b, 0.5)))
  const out = greyed && [...questions.values()].find((els) => !els.some((el) => [0.1, 0.5, 0.9].some((part) => el.contains(at(el, part)))))
  const found = out ? [{ check: 'blocked-answer', what: `with the consent card open, none of the answers ${list(out)} is on screen and "${words(greyed)}" is greyed out, so a new player is stuck` }] : []
  // Whole answers in view and the rest wholly out of it looks like a question with fewer answers. A cut one shows there is more to scroll to.
  const seen = (el) => [0.1, 0.5, 0.9].filter((part) => el.contains(at(el, part))).length
  for (const els of questions.values()) {
    const gone = els.filter((el) => !seen(el))
    if (els.length <= 6 && gone.length && gone.length < els.length && els.every((el) => seen(el) % 3 === 0)) {
      found.push({ check: 'blocked-answer', what: `with the consent card open, the answers ${list(gone)} are out of sight and nothing shows there are more than ${els.length - gone.length}` })
    }
  }
  const before = [...document.querySelectorAll('*')].map((el) => [el, el.scrollTop])
  // A script can scroll a box with hidden overflow and a player cannot, so those are put back each time.
  const hidden = (el) => ['hidden', 'clip'].includes(getComputedStyle(el).overflowY)
  const fixedBoxes = before.filter(([el]) => hidden(el) || (el === document.scrollingElement && hidden(document.body)))
  for (const els of questions.values()) {
    let over = null
    const stuck = els.filter((el) => {
      el.scrollIntoView({ block: 'center', behavior: 'instant' })
      for (const [box, top] of fixedBoxes) if (box.scrollTop !== top) box.scrollTo({ top, behavior: 'instant' })
      const top = at(el, 0.5)
      if (el.contains(top)) return false
      over ??= top?.closest('button, .gs-consent') ?? top
      return true
    })
    if (stuck.length) found.push({ check: 'blocked-answer', what: `with the consent card open, the answers ${list(stuck)} cannot be reached even by scrolling: "${words(over)}" is in the way` })
  }
  // The way on, such as Start. One greyed out waits for an answer, and is not judged.
  const main = [...document.querySelectorAll('[data-gs-main], .gs-game-screen__foot button')].find((el) => shown(el) && !card.contains(el) && !el.disabled && el.getAttribute('aria-disabled') !== 'true')
  if (main) {
    main.scrollIntoView({ block: 'center', behavior: 'instant' })
    for (const [box, top] of fixedBoxes) if (box.scrollTop !== top) box.scrollTo({ top, behavior: 'instant' })
    if (card.contains(at(main, 0.5))) found.push({ check: 'blocked-answer', what: `with the consent card open, "${words(main)}" is under it. The game must leave the card's height free below its main button on this screen` })
  }
  for (const [el, top] of before) if (el.scrollTop !== top) el.scrollTo({ top, behavior: 'instant' })
  return found
}

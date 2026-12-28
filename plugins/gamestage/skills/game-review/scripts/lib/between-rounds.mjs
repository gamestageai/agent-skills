// What the page is told so that a state happens, and what a screen with no round open must not say or offer.
// Nothing in the live game or its content is changed: only what this browser is answered.

const PLAYER_API = '/play/v1/games/'
const ENGINE = /\/api\/(arcade|draft|quiz|auth)\//

/** Whether a request goes to the server that marks plays, and not for the game's words and pictures. */
export const isEngine = ({ pathname }) => pathname.includes(PLAYER_API) || ENGINE.test(pathname)

/** The kind of round a request is about, or null. An arcade game has none: a player can always start. */
export function roundKind({ pathname }) {
  if (/\/rounds\/current\/?$/.test(pathname)) return 'round'
  return /\/api\/(arcade|draft|quiz)\//.exec(pathname)?.[1] ?? null
}

const HOUR = 3_600_000
const runningNow = (event, now) => event.start_at * 1000 <= now && now < event.end_at * 1000

/**
 * What the page is answered in place of `body`, or null to leave the answer alone.
 * `gap` is "no round", when nothing is running, or "empty", when an edition has
 * opened and nobody has put anything in it.
 */
export function withoutRound({ pathname }, gap, now = Date.now()) {
  if (/\/rounds\/current\/?$/.test(pathname)) return { status: 404, change: () => ({ error: { code: 'no_round', message: 'This game has no round on.', retryable: false } }) }
  if (/\/api\/draft\/(me\/)?games\/[^/]+\/?$/.test(pathname)) {
    return { change: (body) => ({ ...body, data: { ...body.data, state: 'closed', closes_at: new Date(now - HOUR).toISOString(), run: null } }) }
  }
  if (/\/api\/quiz\/quizzes\/[^/]+\/?$/.test(pathname) && gap === 'no round') return { change: (body) => ({ ...body, data: { ...body.data, acceptingAnswers: false } }) }
  if (/\/events\/.+\/history\.json$/.test(pathname) && gap === 'empty') return { change: (body) => ({ ...body, timeline: [] }) }
  return null
}

/** Whether an answer says this player has played the round that is open now. A practice does not count. */
export function saysPlayed({ pathname }, body) {
  if (/\/players\/me\/?$/.test(pathname)) return body?.finished === true || body?.attempts_used > 0
  if (/\/api\/quiz\/games\/[^/]+\/me\/?$/.test(pathname)) return body?.data?.plays?.length > 0
  return /\/api\/draft\/(me\/)?games\/[^/]+\/?$/.test(pathname) && Boolean(body?.data?.run)
}

/** A write that starts or makes a play. With no round open, the server refuses it. */
export const isPlay = ({ pathname }) => /\/(plays|answers|runs|picks)\/?$/.test(pathname)

/** A write that holds a choice the player made, and not only the start of a play. */
export const isChoice = ({ pathname }) => /\/(rounds\/[^/]+\/plays|answers|picks)\/?$/.test(pathname)

/** Interaction Cloud packs several messages into one frame, each ended by this. */
const END = '\0'
export const messagesIn = (frame) => frame.split(END).filter(Boolean)

/** The same for one frame of Interaction Cloud's live connection. Null when the page must not get any of it. */
export function frameWithoutRound(frame, gap, now = Date.now()) {
  if (!frame.includes(END)) return messageWithoutRound(frame, gap, now)
  const kept = messagesIn(frame).map((message) => messageWithoutRound(message, gap, now)).filter((message) => message !== null)
  return kept.length ? kept.map((message) => message + END).join('') : null
}

function messageWithoutRound(message, gap, now = Date.now()) {
  if (gap === 'empty') return /^l-[0-9a-f-]+\/(create|update)\//.test(message) ? null : message
  const [, head, json] = /^(l-[0-9a-f-]+\/listings\/\d+\/)(\{[^]*\})$/.exec(message) ?? []
  if (!json) return message
  let listing
  try {
    listing = JSON.parse(json)
  } catch {
    return message // not a listing after all, so there is nothing in it to take away
  }
  if (!Array.isArray(listing.events)) return message
  return head + JSON.stringify({ ...listing, events: listing.events.filter((event) => !runningNow(event, now)) })
}

/** Every moment still to come that an answer gives for something opening or closing, added to `times`. */
export function collectTimes(value, times, now = Date.now(), key = '') {
  if (value && typeof value === 'object') {
    for (const [name, inner] of Object.entries(value)) collectTimes(inner, times, now, Array.isArray(value) ? key : name)
  } else if (/start|open|next|clos|end/i.test(key)) {
    const at = typeof value === 'number' && value > 1e9 && value < 1e11 ? value * 1000 : typeof value === 'string' && /^\d{4}-\d\d-\d\dT/.test(value) ? Date.parse(value) : NaN
    if (at > now) times.add(at)
  }
}

const UNIT = { second: 1000, minute: 60_000, hour: HOUR, day: 24 * HOUR, week: 7 * 24 * HOUR }
const COMES = /\b(open|opens|opening|start|starts|starting|back|return|returns|ready|begin|begins|next|new|live|again|play|playing|arrives?|lands?|drops?)\b/i
// shortcut: English only, add a language when a game in one is reviewed.
const WHEN = [
  [/\bin (?:about |under |just )?(?:a few|a couple of|several|an?|one|two|three|four|five|ten|\d+) (second|minute|hour|day|week)s?\b/i, (m) => UNIT[m[1].toLowerCase()] * (Number(/\d+/.exec(m[0])?.[0]) || { minute: 15, hour: 6, day: 6, week: 4 }[m[1].toLowerCase()] || 60)],
  [/\b(?:any (?:minute|moment)|(?:in )?moments|shortly)\b/i, () => 15 * UNIT.minute],
  [/\b(?:tonight|later today|midnight|midday|noon)\b/i, () => 24 * HOUR],
  [/\bat \d{1,2}(?:[:.]\d\d)?(?: ?[ap]m)?\b|\b\d{1,2} ?[ap]m\b/i, () => 24 * HOUR],
  [/\btomorrow\b/i, () => 48 * HOUR],
  [/\b(?:on |next |every |this )(?:mon|tues|wednes|thurs|fri|satur|sun)day\b|\bnext week\b/i, () => 14 * 24 * HOUR],
]

/** The words that say when play will open, when nothing the page was told says it will open by then: "in a few minutes", or null. */
export function emptyPromise(text, times, now = Date.now()) {
  // "Try again in a minute" is about a fault, and promises no round.
  if (!COMES.test(text.replace(/\btry again\b/gi, ''))) return null
  for (const [pattern, within] of WHEN) {
    const m = pattern.exec(text)
    if (m) return [...times].some((at) => at > now && at - now <= within(m)) ? null : m[0]
  }
  return null
}

/** Controls as a selector, so that the one found at a place in the list can be pressed. */
export const CONTROLS = 'button, [role="button"], a[href]'

// Runs in the page. The words a player can see, whether the game's name is among them, and the controls.
// With `cover`, only what that layer over the whole screen holds.
export async function readScreen({ controls, names, cover: coverSelector }) {
  const cover = coverSelector ? document.querySelector(coverSelector) : null
  const shown = (el) => {
    if (cover && !cover.contains(el)) return false
    const r = el.getBoundingClientRect()
    if (r.width < 3 || r.height < 3 || r.bottom <= 0 || r.top >= innerHeight || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false
    // Words kept for a screen reader sit in a box cut to nothing.
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e)
      if (/^inset\((?:50|100)%/.test(cs.clipPath) || (cs.position === 'absolute' && cs.overflowX !== 'visible' && (e.offsetWidth <= 2 || e.offsetHeight <= 2))) return false
    }
    return !el.closest('.gs-consent, .gs-consent-footer')
  }
  const said = [...document.querySelectorAll('body *')].filter((el) => shown(el) && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
  const lines = said.map((el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim().replace(/\s+/g, ' '))
  const plain = (text) => String(text ?? '').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '')
  // A name drawn as a picture counts when the picture's words or its file's name say so.
  const file = (address) => (/^data:/.test(address ?? '') ? '' : address ?? '').split(/[?#]/)[0].split('/').at(-1).slice(0, 80)
  const pictures = []
  // How wide an image is drawn in its box: a round badge in a full-width strip is not a wide picture.
  const drawnWidth = async (address, r, fit) => {
    if (/cover|fill/.test(fit)) return 0 // a backdrop
    const image = Object.assign(new Image(), { src: address })
    await image.decode().catch(() => {})
    const shape = image.naturalWidth / image.naturalHeight
    return shape >= 1.5 ? Math.min(r.width, r.height * shape) : 0
  }
  let unnamed = false // a wide picture that says nothing, which may well be the name
  for (const el of document.querySelectorAll('body *')) {
    const drawn = [getComputedStyle(el), getComputedStyle(el, '::before'), getComputedStyle(el, '::after')].flatMap((cs) => (cs.content === 'none' ? [] : [...cs.backgroundImage.matchAll(/url\("([^"]+)"\)/g)].map((m) => ({ address: m[1], fit: cs.backgroundSize }))))
    if (el.matches('img')) drawn.push({ address: el.currentSrc, fit: getComputedStyle(el).objectFit === 'cover' ? 'cover' : 'contain' })
    if ((!drawn.length && !el.matches('svg, [role="img"]')) || !shown(el)) continue
    // A label on a section says what the section is, not what its background shows.
    const words = el.matches('img, svg, [role="img"]') ? `${el.getAttribute('alt') ?? ''} ${el.getAttribute('aria-label') ?? ''}`.trim() : ''
    const r = el.getBoundingClientRect()
    pictures.push(`${words} ${drawn.map(({ address }) => file(address)).join(' ')}`)
    if (words) continue
    const widths = await Promise.all(drawn.map(({ address, fit }) => drawnWidth(address, r, fit)))
    if (el.matches('svg') && r.width >= r.height * 1.5) widths.push(r.width)
    if (widths.some((width) => width > innerWidth * 0.25)) unnamed = true
  }
  const seen = [plain(lines.join('')), ...pictures.map(plain)]
  return {
    lines,
    text: lines.join('\n'),
    named: names.some((name) => plain(name) && seen.some((each) => each.includes(plain(name)))),
    unnamed,
    busy: lines.some((line) => /^loading\W*$/i.test(line)) || [...document.querySelectorAll('[role="progressbar"], progress, [aria-busy="true"]')].some(shown),
    controls: [...document.querySelectorAll(controls)].map((el, index) => ({
      index,
      name: (el.innerText?.trim() || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').slice(0, 40),
      marked: el.matches('[data-gamestage-start], [data-gamestage-quiz-start], .gs-boot__play'),
      usable: shown(el) && !el.closest(':disabled, [aria-disabled="true"], [inert]') && getComputedStyle(el).pointerEvents !== 'none',
    })).filter((control) => control.usable),
  }
}

/** Whether a control offers to start the round, by its mark or its words. A practice or a past round can be open when today's is not. */
export const offersStart = ({ name, marked }) => marked || (/^(start|play|begin|kick off|let.?s (go|play)|go)\b/i.test(name) && !/practi[cs]e|past|previous|earlier|yesterday|archive|sound|music|video|other games|more games/i.test(name))
/** Whether a control tries a failed load again. */
export const offersRetry = ({ name }) => /again|retry|reload|refresh|reconnect/i.test(name)

// Whether what is on screen can be read, measured from the picture itself. axe-core cannot
// say when words sit on a gradient or a photograph, which is what a loading screen is.

const LARGE = 3 // WCAG 1.4.3 for large words, and 1.4.11 for a control or a progress bar
const NORMAL = 4.5

const light = ([r, g, b]) => {
  const part = (value) => (value / 255 <= 0.03928 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4)
  return 0.2126 * part(r) + 0.7152 * part(g) + 0.0722 * part(b)
}
/** WCAG's contrast ratio between two colours, each [r, g, b]. */
export const ratio = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05)
const over = ([r, g, b, alpha], under) => [r, g, b].map((value, i) => value * alpha + under[i] * (1 - alpha))
// Rounded down, so 4.49 is never written as the 4.5 it needed to be.
const said = (n) => (Math.floor(n * 10) / 10).toFixed(1)

// Runs in the page. Where each piece of words, each control without any, and each progress bar is.
function onScreen(coverSelector) {
  const cover = coverSelector ? document.querySelector(coverSelector) : null
  const vw = document.documentElement.clientWidth
  const vh = document.documentElement.clientHeight
  const inScope = (el) => (!cover || cover.contains(el)) && !el.closest('.gs-consent, .gs-consent-footer')
  // Words kept for a screen reader sit in a box cut to nothing.
  const spokenOnly = (el) => {
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e)
      if (/^inset\((?:50|100)%/.test(cs.clipPath) || (cs.position === 'absolute' && cs.overflowX !== 'visible' && (e.offsetWidth <= 2 || e.offsetHeight <= 2))) return true
    }
    return false
  }
  const usable = (el) => inScope(el) && !spokenOnly(el) && el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !el.closest(':disabled, [aria-disabled="true"], [aria-hidden="true"], [inert]')
  const inView = (r) => r.width > 2 && r.height > 2 && r.left >= 0 && r.top >= 0 && r.right <= vw + 1 && r.bottom <= vh + 1
  // Nothing drawn over it. Words let a tap through, so the element at the point may be its parent.
  const onTop = (el, r) => {
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return !top || top.contains(el) || el.contains(top)
  }
  const box = (r) => ({ x: r.left, y: r.top, width: r.width, height: r.height })
  const rgba = (text) => {
    const n = /^rgba?\(/.test(text) ? text.match(/[\d.]+/g).map(Number) : null
    if (n) return [n[0], n[1], n[2], n[3] ?? 1]
    const dot = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d')
    dot.fillStyle = text
    dot.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = dot.getImageData(0, 0, 1, 1).data
    return [r, g, b, a / 255]
  }
  const opacity = (el) => {
    let all = 1
    for (let e = el; e; e = e.parentElement) all *= Number(getComputedStyle(e).opacity)
    return all
  }
  const words = []
  const add = (el, text, cs, rects) => {
    const seen = rects.filter((r) => inView(r) && onTop(el, r))
    if (!seen.length || !/[\p{L}\p{N}]/u.test(text)) return
    const size = parseFloat(cs.fontSize)
    const [r, g, b, a] = rgba(cs.webkitTextFillColor || cs.color)
    words.push({
      text: text.trim().replace(/\s+/g, ' ').slice(0, 60), boxes: seen.map(box), colour: [r, g, b, a * opacity(el)],
      large: size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700),
      // A shadow, an outline or a fill cut from a picture can make words read that their colour alone would not.
      helped: cs.textShadow !== 'none' || parseFloat(cs.webkitTextStrokeWidth) > 0 || cs.backgroundClip === 'text',
    })
  }
  const range = document.createRange()
  for (const el of document.querySelectorAll('body *')) {
    if (!usable(el)) continue
    const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim())
    if (own.length) add(el, own.map((n) => n.textContent).join(' '), getComputedStyle(el), own.flatMap((n) => { range.selectNodeContents(n); return [...range.getClientRects()] }))
    if (el.matches('input, textarea') && el.placeholder && !el.value) add(el, el.placeholder, getComputedStyle(el, '::placeholder'), [el.getBoundingClientRect()])
  }
  const parts = []
  for (const el of document.querySelectorAll('button, [role="button"], a[href], input:not([type="hidden"]), select')) {
    const r = el.getBoundingClientRect()
    if (usable(el) && !el.innerText?.trim() && !el.placeholder && inView(r) && onTop(el, r)) parts.push({ kind: 'control', name: (el.getAttribute('aria-label') || el.title || el.tagName.toLowerCase()).trim().slice(0, 40), box: box(r) })
  }
  for (const el of document.querySelectorAll('.gs-boot__bar, progress, [role="progressbar"]')) {
    const r = el.getBoundingClientRect()
    if (!inScope(el) || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || r.width <= 2) continue
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    const over = onTop(el, r) ? null : (top.closest('.gs-consent') ? 'the privacy notice' : top.textContent.trim().replace(/\s+/g, ' ').slice(0, 40))
    parts.push({ kind: 'progress', name: 'the progress bar', under: over, box: { x: r.left - 4, y: r.top - 4, width: r.width + 8, height: r.height + 8 } })
  }
  return { words, parts }
}

// Runs in the page. Hides every word, or stops the loading line where its run shows; gone again when `css` is empty.
function dress(css) {
  const others = document.adoptedStyleSheets.filter((sheet) => !sheet.gameReview)
  if (!css) return void (document.adoptedStyleSheets = others)
  const sheet = Object.assign(new CSSStyleSheet(), { gameReview: true })
  sheet.replaceSync(css)
  document.adoptedStyleSheets = [...others, sheet]
}
const NO_WORDS = '*, *::before, *::after, *::placeholder { color: transparent !important; -webkit-text-fill-color: transparent !important; -webkit-text-stroke-color: transparent !important; text-shadow: none !important; text-decoration-color: transparent !important; transition: none !important }'
const STILL_LINE = '.gs-boot__fill { animation: none !important; transform: none !important }'

// Runs in a blank page. For each box: the middle colour of its pixels, and its darkest and lightest.
async function pixels({ png, boxes, across }) {
  const image = new Image()
  image.src = `data:image/png;base64,${png}`
  await image.decode()
  const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d', { willReadFrequently: true })
  canvas.drawImage(image, 0, 0)
  const scale = image.width / across // pixels in the picture for each one on screen
  const brightness = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b
  return boxes.map((box) => {
    const [x, y] = [Math.max(0, Math.round(box.x * scale)), Math.max(0, Math.round(box.y * scale))]
    const { data } = canvas.getImageData(x, y, Math.max(1, Math.round(box.width * scale)), Math.max(1, Math.round(box.height * scale)))
    const all = []
    for (let i = 0; i < data.length; i += 4) if (data[i + 3]) all.push([data[i], data[i + 1], data[i + 2]])
    if (!all.length) return null
    all.sort((a, b) => brightness(a) - brightness(b))
    return { middle: all[all.length >> 1], darkest: all[0], lightest: all.at(-1) }
  })
}

/**
 * What on screen cannot be read: { faults: [{ kind, name, is, needs }] or [{ kind, name, under }], unsure: [text] }. `kind` is
 * "words", "control" (one with no words in it) or "progress". `scratch` is a blank page of the check's own.
 */
export async function unreadable({ page, frame, scratch, cover }) {
  const { words, parts } = await frame.evaluate(onScreen, cover ?? null)
  // A game inside a host page is placed on the picture by its frame.
  const at = frame === page ? { x: 0, y: 0 } : await (await frame.frameElement()).boundingBox()
  const place = (box) => ({ ...box, x: box.x + at.x, y: box.y + at.y })
  const shoot = async (css, boxes) => {
    if (!boxes.length) return []
    await frame.evaluate(dress, css)
    try {
      const png = (await page.screenshot()).toString('base64')
      return await scratch.evaluate(pixels, { png, boxes: boxes.map(place), across: page.viewportSize().width })
    } finally {
      await frame.evaluate(dress, '')
    }
  }
  const behind = await shoot(NO_WORDS, words.flatMap((word) => word.boxes))
  const drawn = await shoot(STILL_LINE, parts.map((part) => part.box))
  const faults = []
  const unsure = []
  let at0 = 0
  for (const word of words) {
    const grounds = behind.slice(at0, (at0 += word.boxes.length)).filter(Boolean).map(({ middle }) => middle)
    if (!grounds.length) continue
    const is = Math.min(...grounds.map((ground) => ratio(over(word.colour, ground), ground)))
    const needs = word.large ? LARGE : NORMAL
    if (is >= needs) continue
    if (word.helped) unsure.push(word.text)
    else faults.push({ kind: 'words', name: word.text, is: said(is), needs })
  }
  parts.forEach((part, i) => {
    if (part.under) return void faults.push({ kind: part.kind, name: part.name, under: part.under })
    if (!drawn[i]) return
    const is = ratio(drawn[i].darkest, drawn[i].lightest)
    if (is < LARGE) faults.push({ kind: part.kind, name: part.name, is: said(is), needs: LARGE })
  })
  return { faults, unsure }
}

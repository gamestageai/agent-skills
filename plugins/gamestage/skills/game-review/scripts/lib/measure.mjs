// What the quick check measures. Both functions read the screen as it is and
// change nothing. No model is called.

// Runs inside the game's page, so it can use nothing from outside itself.
// Returns the findings for this screen: [{ check, what, el }], `el` the part of the page where one is about a part.
// While a game is played, a loading screen (.gs-boot) is fading over it, so its words and
// buttons are not the game's and are left out. With `cover`, the selector of a layer that
// is the whole screen, that layer is what is measured, and nothing under it.
export function measure({ step, finished, logoHint, strictScroll, cover: coverSelector }) {
  const cover = coverSelector ? document.querySelector(coverSelector) : null
  const NOT_THE_GAME = cover ? '.gs-consent, .gs-consent-footer' : '.gs-consent, .gs-consent-footer, .gs-boot'
  const found = []
  // The screen, not the page: a phone frame widens innerWidth to fit a page that
  // is too wide, which would measure the page against itself.
  const root = document.scrollingElement ?? document.documentElement
  const vw = root.clientWidth || innerWidth
  const vh = root.clientHeight || innerHeight
  const shown = (el) => {
    const r = el.getBoundingClientRect()
    const cs = getComputedStyle(el)
    if (r.width < 2 || r.height < 2 || cs.visibility === 'hidden' || cs.display === 'none') return false
    for (let e = el; e; e = e.parentElement) if (Number(getComputedStyle(e).opacity) === 0) return false
    return true
  }
  // Words kept for a screen reader: inside a box cut to nothing, so nobody sees them and nothing can hide them.
  const spokenOnly = (el) => {
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e)
      if (cs.clip !== 'auto' || /^(inset\((?:50|100)%|circle\(0px)/.test(cs.clipPath)) return true
      if (cs.overflowX !== 'visible' && e.offsetWidth <= 2 && e.offsetHeight <= 2) return true
    }
    return false
  }
  const name = (el) => (el.getAttribute('aria-label') || el.textContent || el.getAttribute('data-key') || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 40)
  // A full-screen dialog (How to play on a first visit) is the screen: measure
  // only inside it, or everything under it reads as covered.
  const modal = cover ?? [...document.querySelectorAll('[aria-modal="true"], dialog[open], [role="dialog"]')].find((d) => {
    if (!shown(d)) return false
    // Opened with showModal() at any size: the browser has made the rest inert.
    if (d.matches('dialog:modal')) return true
    const r = d.getBoundingClientRect()
    return r.width * r.height >= 0.8 * vw * vh
  })
  // Which part of the page a finding is about, whatever it says or measures: its tag, and its own classes or those nearest round it.
  const partOf = (el) => [el.tagName.toLowerCase(), ...(el.closest('[class]:not([class=""])')?.classList ?? [])].join('.')
  // What a player sees at a point of these words. A pop-up that lets taps through is not there for a hit test, so ask as if it took them.
  const topAt = (el, x, y) => {
    if (getComputedStyle(el).pointerEvents !== 'none') return document.elementFromPoint(x, y)
    const [had, value, priority] = [el.hasAttribute('style'), el.style.getPropertyValue('pointer-events'), el.style.getPropertyPriority('pointer-events')]
    el.style.setProperty('pointer-events', 'auto', 'important')
    const top = document.elementFromPoint(x, y)
    if (value) el.style.setProperty('pointer-events', value, priority)
    else el.style.removeProperty('pointer-events')
    if (!had) el.removeAttribute('style')
    return top
  }
  const inScope = (el) => !modal || modal.contains(el)
  // The visible box of the nearest scrolling ancestor: text scrolled out of it is
  // reachable, not hidden.
  const scrollBox = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const oy = getComputedStyle(p).overflowY
      if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight + 1) return p.getBoundingClientRect()
    }
    return null
  }
  // Under a bar or panel that stays put while the page scrolls, with enough
  // scroll left to bring it clear: reachable, so not hidden.
  const scrollsClear = (el, over) => {
    let panel = over
    while (panel && !['fixed', 'sticky'].includes(getComputedStyle(panel).position)) panel = panel.parentElement
    if (!panel || panel.contains(el)) return false
    let scroller = document.scrollingElement
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const oy = getComputedStyle(p).overflowY
      if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight + 1) { scroller = p; break }
    }
    const a = el.getBoundingClientRect(), b = panel.getBoundingClientRect()
    const down = scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop
    return a.bottom - b.top <= down + 1 || b.bottom - a.top <= scroller.scrollTop + 1
  }
  // The part of an element a fan can see: its box cut by the screen and by
  // every ancestor that clips its overflow. Null when nothing is left. A link
  // clipped out of a game's scroll area is reachable by scrolling, and its box
  // still lies under whatever is drawn past the area's edge (a consent strip,
  // say), so its raw box must not be measured.
  const seenBox = (el) => {
    const r = el.getBoundingClientRect()
    let left = Math.max(r.left, 0), top = Math.max(r.top, 0), right = Math.min(r.right, vw), bottom = Math.min(r.bottom, vh)
    for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
      const cs = getComputedStyle(p)
      const clipX = cs.overflowX !== 'visible', clipY = cs.overflowY !== 'visible'
      if (clipX || clipY) {
        const b = p.getBoundingClientRect()
        if (clipX) { left = Math.max(left, b.left); right = Math.min(right, b.right) }
        if (clipY) { top = Math.max(top, b.top); bottom = Math.min(bottom, b.bottom) }
      }
      // A fixed box clips its own children, but nothing above it clips it.
      if (cs.position === 'fixed') break
    }
    return right - left > 1 && bottom - top > 1 ? { left, top, right, bottom } : null
  }
  const controls = [...document.querySelectorAll('button, [role="button"], a[href], input:not([type="hidden"]), select, textarea, [data-key]')]
    .filter((el) => inScope(el) && shown(el) && !(el.tagName === 'INPUT' && Number(getComputedStyle(el).opacity) === 0))
    .filter((el, i, all) => !all.some((o, j) => j !== i && o.contains(el) && o !== el && o.matches('button, [role="button"], a[href]')))

  // 1. A control another element sits on top of, at its centre.
  for (const el of controls) {
    const r = el.getBoundingClientRect()
    const x = r.left + r.width / 2
    const y = r.top + r.height / 2
    if (x < 0 || y < 0 || x > vw || y > vh) continue
    // Clipped out of view at its centre is reachable, not covered.
    const seen = seenBox(el)
    if (!seen || y < seen.top || y > seen.bottom || x < seen.left || x > seen.right) continue
    const top = document.elementFromPoint(x, y)
    if (top && top !== el && !el.contains(top) && !top.contains(el) && !scrollsClear(el, top)) {
      const over = top.closest('button, [role="button"], a[href], [data-key]') ?? top
      found.push({ check: 'covered', what: `"${name(el)}" is under "${name(over)}"`, el: partOf(over), at: [Math.round(x), Math.round(y)] })
    }
  }
  // 2. Two controls whose boxes overlap (one not inside the other).
  for (let i = 0; i < controls.length; i++)
    for (let j = i + 1; j < controls.length; j++) {
      const a = seenBox(controls[i])
      const b = seenBox(controls[j])
      if (!a || !b) continue
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left)
      const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
      // A row passing behind a bar that stays put is how a scrolling list looks, here as in 1.
      if (w > 4 && h > 4 && !scrollsClear(controls[i], controls[j]) && !scrollsClear(controls[j], controls[i])) found.push({ check: 'overlap', what: `"${name(controls[i])}" and "${name(controls[j])}" overlap by ${Math.round(w)}x${Math.round(h)}px`, el: partOf(controls[j]) })
    }
  // 3. A control off the side, or below the fold where nothing scrolls to it.
  // Below the fold on a page that scrolls is the one scroll area doing its job.
  const scrollsTo = (el) => {
    for (let p = el.parentElement; p; p = p.parentElement) {
      const oy = getComputedStyle(p).overflowY
      if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight + 1) return true
    }
    const root = document.scrollingElement
    return root.scrollHeight > root.clientHeight + 1 && getComputedStyle(document.body).overflowY !== 'hidden'
  }
  // With strictScroll, a page that has to scroll to reach a control is a finding too:
  // only a list scrolling inside a box that ends on screen, or a footer, may hide one.
  const reachable = strictScroll ? (el) => Boolean(el.closest('footer')) || (scrollBox(el)?.bottom ?? Infinity) <= vh + 1 : scrollsTo
  for (const el of controls) {
    const r = el.getBoundingClientRect()
    if ((r.bottom > vh + 1 && !reachable(el)) || r.right > vw + 1 || r.left < -1) found.push({ check: 'off-screen', what: `"${name(el)}" ends at ${Math.round(r.right)}x${Math.round(r.bottom)} in a ${vw}x${vh} frame`, el: partOf(el) })
  }
  // How near words may come to the side of the box they sit in.
  const EDGE_PX = 5
  // The nearest box round some words that a player can see: a fill of its own, or an outline on both sides.
  const boxRound = (el) => {
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e)
      if (cs.display === 'inline') continue
      const sides = ['Left', 'Right'].every((side) => parseFloat(cs[`border${side}Width`]) > 0 && cs[`border${side}Style`] !== 'none' && !/rgba\([^)]*, 0\)|transparent/.test(cs[`border${side}Color`]))
      if (sides || !/rgba\([^)]*, 0\)|transparent/.test(cs.backgroundColor)) return e
    }
    return null
  }
  // A flex row can leave a label a full line high but no room for its words. shown() skips it.
  const ownWords = (el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').trim().replace(/\s+/g, ' ')
  const labels = [...document.querySelectorAll('body *')].filter((el) => (!cover || cover.contains(el)) && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
  const texts = labels.filter((el) => shown(el) && !spokenOnly(el))
  for (const el of labels) {
    const r = el.getBoundingClientRect()
    if (r.width >= 2 || r.height < 8 || r.right < 0 || r.left >= vw || r.bottom <= 0 || r.top >= vh) continue
    if (!inScope(el) || el.closest(`${NOT_THE_GAME}, [hidden], [aria-hidden="true"], dialog:not([open]), details:not([open])`)) continue
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || spokenOnly(el)) continue
    const words = ownWords(el)
    const control = el.closest('button, [role="button"], [role="radio"], a[href], [data-key]')
    if (control && texts.some((other) => control.contains(other) && ownWords(other) === words && seenBox(other))) continue
    const where = control ? ` in the "${name(control)}" button` : ''
    found.push({ check: 'squeezed-words', what: `"${words.slice(0, 40)}" has less than 2px of space${where}`, el: partOf(el) })
  }
  for (const el of texts) {
    const cs = getComputedStyle(el)
    const t = el.textContent.trim().replace(/\s+/g, ' ')
    const px = parseFloat(cs.fontSize)
    // 4. Text cut off by its own box. Dots are drawn for a word a fraction of a pixel too
    //    wide, which scrollWidth, a whole number, does not show.
    {
      const range = document.createRange()
      range.selectNodeContents(el)
      const wide = range.getBoundingClientRect().width
      const room = el.getBoundingClientRect().width - ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'].reduce((sum, side) => sum + parseFloat(cs[side]), 0)
      const dots = cs.textOverflow === 'ellipsis' && cs.overflowX !== 'visible' && wide > room + 0.05
      if ((cs.overflow + cs.overflowX).includes('hidden') && (dots || el.scrollWidth > el.clientWidth + 1)) found.push({ check: 'clipped', what: `"${t.slice(0, 40)}" is cut off (${dots ? wide.toFixed(1) : el.scrollWidth}px in ${dots ? room.toFixed(1) : el.clientWidth}px)`, el: partOf(el) })
    }
    // 4b. Text hidden by something drawn over it, or by a scrolling box it sits outside of:
    //     the point at its centre belongs to another element.
    {
      const range = document.createRange()
      range.selectNodeContents(el)
      const g = range.getBoundingClientRect()
      const x = g.left + g.width / 2
      const y = g.top + g.height / 2
      const box = scrollBox(el)
      const scrolledAway = box && (y < box.top || y > box.bottom || x < box.left || x > box.right)
      if (inScope(el) && !scrolledAway && g.width > 1 && x > 0 && y > 0 && x < vw && y < vh) {
        const top = topAt(el, x, y)
        if (top && top !== el && !el.contains(top) && !top.contains(el) && !scrollsClear(el, top)) found.push({ check: 'hidden-text', what: `"${t.slice(0, 40)}" is hidden under "${name(top.closest('button, [role="button"], a[href]') ?? top)}"`, el: partOf(el) })
      }
    }
    // 4c. Two words that read as one: the space between them, letter spacing and kerning
    //     taken off, is under 0.15 of the type size. A usual one is 0.18 or more. A space
    //     where a line wraps has no width, so both words must be on one line.
    if (inScope(el)) {
      const range = document.createRange()
      const box = (n, at) => {
        range.setStart(n, at)
        range.setEnd(n, at + 1)
        return range.getBoundingClientRect()
      }
      // Each space with the whole word on either side, so "one two three" gives both.
      const spaces = [...el.childNodes].filter((n) => n.nodeType === 3).flatMap((n) => [...n.textContent.matchAll(/(?<=(\S+)) (?=(\S+))/g)].map((m) => [n, m]))
      const tight = spaces.find(([n, m]) => box(n, m.index).width < px * 0.15 && Math.abs(box(n, m.index - 1).top - box(n, m.index + 1).top) < 2)
      if (tight) found.push({ check: 'tight-words', what: `"${tight[1][1]} ${tight[1][2]}" reads as one word: the space is too narrow for ${px}px type`, el: partOf(el) })
    }
    // 4d. Words against the edge of the filled or outlined box they sit in. A small badge is all edge, so only a wide box counts.
    if (inScope(el) && !el.closest(NOT_THE_GAME)) {
      const box = el.closest('button, a') ? null : boxRound(el)
      const range = document.createRange()
      // Its own words, without the badge or mark beside them.
      const lines = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).flatMap((n) => { range.selectNodeContents(n); return [...range.getClientRects()] }).filter((r) => r.width > 1)
      if (box && lines.length) {
        const b = box.getBoundingClientRect()
        const gap = Math.min(Math.min(...lines.map((r) => r.left)) - b.left, b.right - Math.max(...lines.map((r) => r.right)))
        if (b.width > 120 && gap > -1 && gap < EDGE_PX) found.push({ check: 'edge-text', what: `"${t.slice(0, 40)}" sits ${Math.max(0, Math.round(gap))}px from the edge of its box: give the words at least 8px`, el: partOf(el) })
      }
    }
    // 5. Text below 12px.
    if (px < 12) found.push({ check: 'small-text', what: `"${t.slice(0, 40)}" at ${px}px`, el: partOf(el) })
    // 6. An eyebrow: small capitals, spaced out.
    const caps = cs.textTransform === 'uppercase' || (t.length > 3 && t === t.toUpperCase() && /[A-Z]{3}/.test(t))
    if (caps && px <= 14 && parseFloat(cs.letterSpacing) > 0.5 && !el.closest('[data-key], button')) found.push({ check: 'eyebrow', what: `"${t.slice(0, 40)}" is a small spaced capital label`, el: partOf(el) })
  }
  // 6b. Two pieces of text on one line with no space between them, so they read as one: "Today's scoreDay 1".
  //     One of them holds a space, so a name styled in two halves is not one.
  {
    const range = document.createRange()
    const pieces = texts.filter(inScope).flatMap((el) => [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim())).sort((m, n) => (m.compareDocumentPosition(n) & 4 ? -1 : 1))
    // From its first letter to its last: a space a player can see at either end is then part of the gap.
    const box = (n) => {
      const text = n.textContent
      range.setStart(n, text.length - text.trimStart().length)
      range.setEnd(n, text.trimEnd().length)
      return range.getBoundingClientRect()
    }
    for (let i = 0; i + 1 < pieces.length; i++) {
      const [a, b] = [pieces[i], pieces[i + 1]]
      const [said, next] = [a.textContent.trim(), b.textContent.trim()]
      if (a.parentElement === b.parentElement || !/\p{L}{2}$/u.test(said) || !/^[\p{Lu}\d]/u.test(next) || !/\s/.test(said + next)) continue
      const [p, q] = [box(a), box(b)]
      const px = Math.min(...[a, b].map((n) => parseFloat(getComputedStyle(n.parentElement).fontSize)))
      const oneLine = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > px * 0.5
      if (oneLine && Math.abs(q.left - p.right) < px * 0.15) found.push({ check: 'run-together', what: `"${said.slice(-30)}" and "${next.slice(0, 30)}" have no space between them` })
    }
  }
  // 6c. A box round something nobody can press. A game moves the focus to a heading so a screen reader says it, and
  //     the browser draws its own ring there. showRing(), below, has asked for the ring a phone would draw.
  {
    const el = document.activeElement
    if (el && el !== document.body && el.getAttribute('tabindex') === '-1' && !el.matches('button, a[href], input, select, textarea, [role="button"], [role="dialog"], dialog') && shown(el) && inScope(el)) {
      const cs = getComputedStyle(el)
      if (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) found.push({ check: 'focus-box', what: `"${name(el)}" has a focus ring round it, and nobody can press it: keep the focus there for screen readers and set outline: none on it`, el: partOf(el) })
    }
  }
  // 6d. A library cell that draws its own tick or cross, with the game's own drawn over it.
  for (const cell of document.querySelectorAll('.gs-segments__segment')) {
    if (!shown(cell) || !inScope(cell) || ![...cell.querySelectorAll('.gs-glyph')].some(shown) || !/[✓✔✕✖✗✘×]/.test(cell.textContent)) continue
    found.push({ check: 'two-marks', what: `a step shows two marks: the component draws its own tick or cross, and the game puts "${cell.textContent.trim().slice(0, 10)}" over it. Pass the state and leave the mark out` })
    break
  }
  // 7. The same sentence on screen twice.
  // Copies that each sit in a different question are content: two matches on the same court. A copy's
  // question is the smallest box round it that holds two or more answers.
  // Any button may be an answer, except a game's main action and Gamestage's own.
  const answers = [...document.querySelectorAll('[role="radio"], input[type="radio"], button:not([data-gs-main])')].filter((b) => !b.closest(NOT_THE_GAME))
  const questionOf = (el) => {
    let box = el.parentElement
    while (box && answers.filter((a) => box.contains(a)).length < 2) box = box.parentElement
    return box
  }
  const eachInItsOwnQuestion = (copies) => {
    const boxes = copies.map(questionOf)
    return boxes.every((box, i) => box && copies.every((c, j) => i === j || !box.contains(c)))
  }
  const seen = new Map()
  for (const el of texts) {
    if (el.closest('[data-key]')) continue
    const t = el.textContent.trim().replace(/\s+/g, ' ')
    if (t.length < 15) continue
    if (texts.some((o) => o !== el && o.contains(el) && o.textContent.trim().replace(/\s+/g, ' ') === t)) continue
    seen.set(t, [...(seen.get(t) ?? []), el])
  }
  for (const [t, copies] of seen) if (copies.length > 1 && !eachInItsOwnQuestion(copies)) found.push({ check: 'duplicate', what: `"${t.slice(0, 50)}" is on screen ${copies.length} times`, el: partOf(copies[0]) })
  // 8. A tile letter outside its tile.
  for (const tile of document.querySelectorAll('[data-guess] [data-gs-mark], [data-guess] [data-mark], .wg-tile')) {
    if (!shown(tile) || !tile.textContent.trim()) continue
    const range = document.createRange()
    range.selectNodeContents(tile)
    const g = range.getBoundingClientRect()
    const r = tile.getBoundingClientRect()
    if (g.width && (g.left < r.left - 1 || g.right > r.right + 1 || g.top < r.top - 1 || g.bottom > r.bottom + 1)) {
      found.push({ check: 'tile-fit', what: `letter "${tile.textContent.trim()}" spills out of a ${Math.round(r.width)}px tile` })
      break
    }
  }
  // 8b. A played tile you cannot see: no fill and no edge against the page.
  const bg = getComputedStyle(document.body).backgroundColor
  for (const tile of document.querySelectorAll('[data-guess] [data-gs-mark="absent"], [data-guess] [data-mark="absent"]')) {
    if (!shown(tile)) continue
    const cs = getComputedStyle(tile)
    const fill = cs.backgroundColor
    const noFill = fill === 'rgba(0, 0, 0, 0)' || fill === 'transparent' || fill === bg
    const noEdge = parseFloat(cs.borderTopWidth) === 0 || cs.borderTopColor === 'rgba(0, 0, 0, 0)' || cs.borderTopColor === bg
    const noRing = !cs.boxShadow || cs.boxShadow === 'none'
    if (noFill && noEdge && noRing) {
      found.push({ check: 'invisible-tile', what: `a missed letter "${tile.textContent.trim()}" has no tile: no fill, edge or ring` })
      break
    }
  }
  // 9. Sideways scroll.
  if (root.scrollWidth > vw + 1) found.push({ check: 'sideways', what: `the page is ${root.scrollWidth}px wide in a ${vw}px frame` })
  // A short body leaves html showing below it. Count only clear rows, even when a fixed bar lets taps through.
  const html = getComputedStyle(document.documentElement)
  const clear = (colour) => /transparent|rgba\([^)]*, 0\)/.test(colour)
  let bottom = Math.max(0, document.body.getBoundingClientRect().bottom)
  if (!cover && vh - bottom >= 8 && html.backgroundImage === 'none' && html.backgroundColor !== bg &&
      !clear(html.backgroundColor) && !clear(bg) && ![...document.querySelectorAll('.gs-boot')].some(shown)) {
    const boxes = [...document.querySelectorAll('body *')].filter((el) => el.getBoundingClientRect().bottom > bottom && shown(el))
      .map(seenBox).filter(Boolean).sort((a, b) => a.top - b.top)
    let band = 0
    for (const box of boxes) {
      band = Math.max(band, box.top - bottom)
      bottom = Math.max(bottom, box.bottom)
    }
    band = Math.max(band, vh - bottom)
    if (band >= 8) found.push({ check: 'page-band', what: `The ${Math.floor(band)}px band below the body shows html's colour, ${html.backgroundColor}. Give html the body's colour, ${bg}` })
  }
  // The page sets no font, so Gamestage's privacy bar and links show the browser's own. Only where there are any.
  if (document.querySelector('.gs-consent, .gs-consent-footer') && /^"?times/i.test(getComputedStyle(document.body).fontFamily)) found.push({ check: 'no-font', what: 'the body sets no font, so the privacy bar and links show in the browser\'s own' })
  // The game's button styles reach Gamestage's privacy link and make a box of it.
  const link = document.querySelector('.gs-links__toggle')
  if (link && shown(link) && !/rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(link).backgroundColor)) found.push({ check: 'styled-link', what: 'the game\'s button styles reach Gamestage\'s "Privacy and help" link' })
  // An empty value drawn as a word, such as a score the server has not given yet.
  const empty = texts.find((el) => !el.closest(NOT_THE_GAME) && /^(null|undefined|NaN|\[object Object\])$/.test(el.textContent.trim()))
  if (empty) found.push({ check: 'empty-value', what: `the screen reads "${empty.textContent.trim()}" where a value should be` })
  // A phone's column in the middle of a computer's screen. A loading screen is meant to be a mark in the middle.
  if (vw >= 1000 && !cover) {
    const drawn = [...document.querySelectorAll('h1, h2, h3, p, img, button')].filter((el) => shown(el) && inScope(el) && !el.closest(NOT_THE_GAME)).map((el) => el.getBoundingClientRect())
    const across = drawn.length ? Math.max(...drawn.map((r) => r.right)) - Math.min(...drawn.map((r) => r.left)) : vw
    if (across < vw * 0.5) found.push({ check: 'phone-column', what: `the game is ${Math.round(across)}px across in the middle of a ${vw}px screen` })
  }
  // 10. The first screen shows a logo; the finish shows a picture.
  const imgs = [...document.querySelectorAll('img, svg image, [style*="background-image"]')].filter(shown)
  // One reader for both logo checks, so a logo drawn as a background image is found and measured alike.
  const imageOf = (i) => i.currentSrc || i.getAttribute('src') || i.getAttribute('href') || i.style.backgroundImage || ''
  if (step === 'first' && logoHint && !imgs.some((i) => imageOf(i).includes(logoHint))) found.push({ check: 'no-logo', what: `no image from ${logoHint} on the first screen` })
  // The logo is the first screen's identity: at least half the screen wide.
  if (step === 'first' && logoHint) {
    const logo = imgs.find((i) => imageOf(i).includes(logoHint))
    const w = logo ? logo.getBoundingClientRect().width : 0
    if (logo && vw < 768 && w < vw * 0.5) found.push({ check: 'small-logo', what: `the logo is ${Math.round((100 * w) / vw)}% of the screen width; it should be at least half` })
  }
  if (finished) {
    const pics = imgs.filter((i) => i.tagName !== 'IMG' || i.naturalWidth > 0).filter((i) => i.getBoundingClientRect().width >= 64)
    // A scene the game draws itself is a picture too. An icon is smaller, and a logo sits in a header or a link.
    const drawn = [...document.querySelectorAll('svg')].some((i) => shown(i) && !i.closest(`header, a, button, ${NOT_THE_GAME}`) && i.getBoundingClientRect().width >= 120 && i.getBoundingClientRect().height >= 64)
    if (!drawn && !pics.some((i) => !logoHint || !(i.currentSrc || i.getAttribute('src') || '').includes(logoHint))) found.push({ check: 'no-picture', what: 'the finish shows no picture of the answer' })
    // The finish must hold something to do below the result: Share, Next, a
    // reason to come back. Header links (How to play) do not count.
    const board = document.querySelector('[data-guess]')
    const below = board ? board.getBoundingClientRect().bottom : vh / 3
    const next = controls.filter((el) => { const r = el.getBoundingClientRect(); return r.top > below && r.bottom <= vh && !el.closest('[data-key]') })
    if (next.length === 0) found.push({ check: 'dead-end', what: 'the finish has nothing to press below the result' })
    // A finish that leaves most of the screen empty.
    const boxes = [...document.querySelectorAll('body *')].filter((el) => shown(el) && el.children.length === 0).map((el) => el.getBoundingClientRect()).filter((r) => r.bottom > 0 && r.top < vh)
    const lowest = Math.max(0, ...boxes.map((r) => r.bottom))
    if (vh - lowest > vh * 0.3) found.push({ check: 'empty', what: `the bottom ${Math.round(((vh - lowest) / vh) * 100)}% of the finish is empty` })
  }
  return found
}

// This browser draws no ring on a heading the game moved the focus to after a tap, and an iPhone does. After any key
// it draws one too, so press Shift, which types nothing. Only with the focus on such a heading, so a game never sees it otherwise.
export async function showRing(page, frame) {
  if (await frame.evaluate(() => document.activeElement?.getAttribute('tabindex') === '-1')) await page.keyboard.press('Shift')
}

// The game's controls that the host page draws over. The game is on another
// origin, so its controls are read inside its frame, then placed on the host page
// by the iframe's position and compared with each band the host marks
// [data-host-chrome]. Compared by position, not by hit testing: the bands let taps
// through (pointer-events: none), so elementFromPoint would see past them.
export async function hostCover(page, frame) {
  const host = await page.evaluate(() => {
    const f = document.querySelector('iframe')
    const fr = f ? f.getBoundingClientRect() : { left: 0, top: 0 }
    const bands = [...document.querySelectorAll('[data-host-chrome]')].map((b) => { const r = b.getBoundingClientRect(); return { name: b.getAttribute('data-host-chrome'), l: r.left, t: r.top, r: r.right, b: r.bottom } }).filter((b) => b.r - b.l > 0 && b.b - b.t > 0)
    return { fx: fr.left, fy: fr.top, bands }
  })
  if (!host.bands.length) return []
  const ctl = await frame.evaluate(() => [...document.querySelectorAll('button, [role="button"], a[href], [data-key]')].filter((el) => {
    const r = el.getBoundingClientRect()
    const cs = getComputedStyle(el)
    return r.width > 2 && r.height > 2 && cs.visibility !== 'hidden' && cs.display !== 'none'
  }).map((el) => { const r = el.getBoundingClientRect(); return { name: (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30), l: r.left, t: r.top, r: r.right, b: r.bottom } }))
  const found = []
  for (const c of ctl) {
    const box = { l: c.l + host.fx, t: c.t + host.fy, r: c.r + host.fx, b: c.b + host.fy }
    for (const band of host.bands) {
      const w = Math.min(box.r, band.r) - Math.max(box.l, band.l)
      const h = Math.min(box.b, band.b) - Math.max(box.t, band.t)
      if (w > 2 && h > 2) found.push({ check: 'under-host', what: `"${c.name}" is under the host's ${band.name} band by ${Math.round(h)}px` })
    }
  }
  return found
}

// Before any control is scrolled into reach, even on questions between screenshots.
export function inView({ step, logoHint }) {
  const findings = [], pictures = []
  const root = document.scrollingElement ?? document.documentElement
  const vw = root.clientWidth || innerWidth, vh = root.clientHeight || innerHeight
  const shown = (el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
  const modal = [...document.querySelectorAll('dialog:modal, [aria-modal="true"]')].find(shown)
  const game = (el) => (!modal || modal.contains(el)) && !el.closest('.gs-boot, .gs-consent, .gs-consent-footer, [hidden]') && shown(el)
  const part = (el) => [el.localName, ...el.classList].join('.')
  // Only a box inside the page can cut a line. The window's edge on a long page is a fold.
  const visible = (el, r, parent) => {
    let { top, bottom, left, right } = r
    for (let p = parent; p && p !== document.documentElement; p = p.parentElement) {
      const cs = getComputedStyle(p)
      if (cs.clip !== 'auto' || /^inset\((50|100)%/.test(cs.clipPath)) return null
      if (cs.display !== 'inline' && (cs.overflowX !== 'visible' || cs.overflowY !== 'visible')) {
        const b = p.getBoundingClientRect()
        const x = b.left + p.clientLeft, y = b.top + p.clientTop
        if (cs.overflowX !== 'visible') { left = Math.max(left, x); right = Math.min(right, x + p.clientWidth) }
        if (cs.overflowY !== 'visible') { top = Math.max(top, y); bottom = Math.min(bottom, y + p.clientHeight) }
      }
      if (cs.position === 'fixed') break
    }
    if (parent !== el && root.scrollHeight <= vh + 1) {
      top = Math.max(0, top)
      bottom = Math.min(vh, bottom)
    }
    left = Math.max(0, left)
    right = Math.min(vw, right)
    if (right - left < 2 || bottom <= 0 || top >= vh || bottom <= top) return null
    const x = (left + right) / 2
    // A button or a label inside a fixed bar can be the part the hit test finds.
    const bar = (y) => {
      for (let p = document.elementFromPoint(x, y); p && !p.contains(el) && !el.contains(p); p = p.parentElement) {
        if (/^(fixed|sticky)$/.test(getComputedStyle(p).position)) return p.getBoundingClientRect()
      }
    }
    const above = bar(top + 0.5), below = bar(bottom - 0.5)
    if (above) top = Math.max(top, above.bottom)
    if (below) bottom = Math.min(bottom, below.top)
    return bottom > top && top < vh && bottom > 0 ? { height: bottom - top, width: right - left } : null
  }
  const seen = new Map()
  for (const el of document.querySelectorAll('img, svg, canvas')) {
    if (!game(el) || el.closest('header, nav, footer, button, a, [role="banner"], [role="toolbar"], [role="progressbar"], .gs-glyph, .gs-game-screen__head, .icon, .logo, .bar')) continue
    const src = el.currentSrc || el.getAttribute('src') || ''
    if (logoHint && src.includes(logoHint)) continue
    const r = el.getBoundingClientRect()
    const box = visible(el, r, el.parentElement)
    if (!box || box.width < 64) continue
    const name = el.getAttribute('aria-label') || el.alt || el.querySelector('title')?.textContent || el.id || (!src.startsWith('data:') && src.split('/').pop()) || part(el)
    const id = [el.localName, el.id, src.startsWith('data:') ? src.length : src, name, el.getAttribute('viewBox')].join('|')
    seen.set(id, (seen.get(id) ?? 0) + 1)
    // A wide logo at its own shape is thin, not squeezed.
    // An SVG with no viewBox, or a canvas, has only the size written on it. A percentage is not a size.
    const written = (side) => (/^\d+(\.\d+)?(px)?$/.test(el.getAttribute(side) ?? '') ? parseFloat(el.getAttribute(side)) : 0)
    const own = el.viewBox?.baseVal?.height ? el.viewBox.baseVal
      : el.naturalHeight ? { width: el.naturalWidth, height: el.naturalHeight }
      : { width: written('width'), height: written('height') }
    const ownShape = own.height > 0 && box.width / box.height <= (own.width / own.height) * 1.5
    pictures.push({ key: `${id}|${seen.get(id)}`, name: name.slice(0, 60), el: part(el), height: box.height, width: box.width, ownShape })
  }
  const range = document.createRange()
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const el = n.parentElement
    if (!n.data.trim() || !game(el) || el.closest('svg, [aria-hidden="true"]')) continue
    range.selectNodeContents(n)
    const lines = range.getClientRects()
    for (const r of lines) {
      if (r.width < 2 || r.bottom <= 0 || r.top >= vh) continue
      const box = visible(el, r, el)
      // A few missing pixels can be empty leading. A sliver in view is mostly off screen.
      if (!box || box.height < r.height * 0.2 || box.height > r.height * 0.75) continue
      // The cut may be many lines past the first words of the paragraph.
      const words = lines.length === 1 ? n.data.trim().replace(/\s+/g, ' ') : [...n.data.matchAll(/\S+/g)].filter((m) => {
        range.setStart(n, m.index)
        range.setEnd(n, m.index + m[0].length)
        return [...range.getClientRects()].some((word) => Math.abs(word.top - r.top) < 1)
      }).map((m) => m[0]).join(' ')
      if (words) findings.push({ check: 'cut-line', step, line: words, what: `only ${Math.round(box.height)}px of the ${Math.round(r.height)}px line "${words.slice(0, 60)}" show`, el: part(el) })
    }
  }
  return { pictures, findings }
}

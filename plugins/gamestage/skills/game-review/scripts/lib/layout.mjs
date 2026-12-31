// How a screen's words are set: the lines each takes, and the height of each card. It
// judges nothing: two versions of a game are compared by it, to find words that wrap
// in the new one and did not in the old. No model is called.

// Runs in the page. { texts: [{ t, el, lines, box, cut? }], boxes: [{ t, el, h, line, box }] }:
// `cut` is true only where an ellipsis or a line limit cuts words short.
// `t` the words, `el` the part of the page, `line` the height of one line of a card's words,
// and `box` the place in `boxes` of the card round it, or -1.
export function layout() {
  const shown = (el) => el.getBoundingClientRect().height > 1 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !el.closest('.gs-boot, .gs-consent, .gs-consent-footer')
  const partOf = (el) => [el.tagName.toLowerCase(), ...(el.closest('[class]:not([class=""])')?.classList ?? [])].join('.')
  const words = (el) => el.textContent.trim().replace(/\s+/g, ' ').slice(0, 200)
  const seen = (colour) => !/^(transparent|rgba\(.*, 0\))$/.test(colour)
  // A card: a fill of its own, or an outline on both sides.
  const isCard = (el) => {
    const cs = getComputedStyle(el)
    return cs.display !== 'inline' && (seen(cs.backgroundColor) || ['Left', 'Right'].every((side) => parseFloat(cs[`border${side}Width`]) > 0 && cs[`border${side}Style`] !== 'none' && seen(cs[`border${side}Color`])))
  }
  const all = [...document.querySelectorAll('body *')].filter(shown)
  const cards = all.filter((el) => el.textContent.trim() && isCard(el))
  const cardRound = (el) => {
    for (let e = el; e; e = e.parentElement) if (cards.includes(e)) return cards.indexOf(e)
    return -1
  }
  const range = document.createRange()
  const texts = []
  const lineIn = cards.map(() => Infinity)
  for (const el of all) {
    const rects = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).flatMap((n) => { range.selectNodeContents(n); return [...range.getClientRects()] }).filter((r) => r.width > 1).sort((a, b) => a.top - b.top)
    if (!rects.length) continue
    let lines = 0
    let foot = -Infinity
    for (const r of rects) if (r.top > foot - r.height / 2) { lines += 1; foot = r.bottom }
    const box = cardRound(el)
    for (let i = box; i >= 0; i = cardRound(cards[i].parentElement)) lineIn[i] = Math.min(lineIn[i], rects[0].height)
    // A span can hold the words while the paragraph sets the limit.
    let block = el
    while (block.parentElement && getComputedStyle(block).display === 'inline') block = block.parentElement
    const cs = getComputedStyle(block)
    // scrollWidth is a whole number, and a word a fraction of a pixel too wide is cut all the same.
    range.selectNodeContents(block)
    const room = block.getBoundingClientRect().width - ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'].reduce((sum, side) => sum + parseFloat(cs[side]), 0)
    const ellipsis = cs.textOverflow === 'ellipsis' && cs.overflowX !== 'visible' && (block.scrollWidth > block.clientWidth || range.getBoundingClientRect().width > room + 0.05)
    const clamped = parseInt(cs.webkitLineClamp, 10) > 0 && block.scrollHeight > block.clientHeight
    const text = { t: words(el), el: partOf(el), lines, box }
    if (ellipsis || clamped) {
      const edge = block.getBoundingClientRect()
      if (block === el || rects.some((r) => (ellipsis && (r.right > edge.right || r.left < edge.left)) || (clamped && r.bottom > edge.bottom))) text.cut = true
    }
    texts.push(text)
  }
  return { texts, boxes: cards.map((el, i) => ({ t: words(el), el: partOf(el), h: Math.round(el.getBoundingClientRect().height), line: Number.isFinite(lineIn[i]) ? Math.round(lineIn[i]) : null, box: cardRound(el.parentElement) })) }
}

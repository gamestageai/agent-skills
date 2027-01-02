// Turns what each screen showed into one list a person can work through.

/** Every state, by the name a report uses. */
export const STATES = ['Loading', 'No round open', 'Round open with nothing in it', 'Already played today', 'Slow connection', 'Failed load', 'Reload in the middle of a play', 'Return visit']

// A line can lose a different number of pixels each time it appears.
const keyOf = (f, size) => f.line ? `${f.check}|${size.split('x')[0]}|${f.line}` : `${f.check}|${f.what}`

/** Groups the same finding at several steps into one: [{ check, what, where, els }]. `els`: the parts of the page it is about, so a later version's findings can be matched whatever their words say. */
export function groupFindings(report) {
  const grouped = new Map()
  for (const r of report)
    for (const { el, step, ...f } of r.findings) {
      const k = keyOf(f, r.size)
      const g = grouped.get(k) ?? { ...f, where: [] }
      if (el) g.els = [...new Set([...(g.els ?? []), el])]
      const where = `${r.size} ${r.scenario}/${step ?? r.step}`
      if (!step || !g.where.includes(where)) g.where.push(where)
      grouped.set(k, g)
    }
  // A control covering many others is one fault: "Guess covers 19 keys".
  const covers = new Map()
  for (const [k, g] of grouped) {
    const m = /^"(.+)" is under "(.+)"$/.exec(g.what) ?? /^"(.+)" and "(.+)" overlap by/.exec(g.what)
    if (!m || !['covered', 'overlap'].includes(g.check)) continue
    const top = m[2]
    const c = covers.get(top) ?? { check: 'covers', what: '', under: new Set(), where: new Set(), els: new Set() }
    c.under.add(m[1])
    g.where.forEach((w) => c.where.add(w))
    g.els?.forEach((el) => c.els.add(el))
    covers.set(top, c)
    grouped.delete(k)
  }
  for (const [top, c] of covers) {
    const what = `"${top}" covers ${c.under.size} control${c.under.size > 1 ? 's' : ''} (${firstFew([...c.under], 6)})`
    grouped.set(`covers|${top}`, { check: 'covers', what, where: [...c.where], ...(c.els.size ? { els: [...c.els] } : {}) })
  }
  return [...grouped.values()].sort((a, b) => a.check.localeCompare(b.check))
}

/**
 * Splits the faults into { findings, unsure }. One seen only on screens this check
 * may have affected is unsure: the game may not have it.
 */
export function sortFindings(report) {
  const findings = groupFindings(report.filter((r) => !r.doubt))
  const sure = new Set(findings.map((f) => keyOf(f, f.where[0])))
  const unsure = groupFindings(report.filter((r) => r.doubt)).filter((f) => !sure.has(keyOf(f, f.where[0])))
  return { findings, unsure }
}

/** The same thing not checked at every size is said once. */
export const withoutRepeats = (notChecked) => [...new Map(notChecked.map((item) => [`${item.what}|${item.why}`, item])).values()]

/** The states as lines of a report: which were seen, which the game does not have, and which nobody saw. */
function statesToMarkdown(states) {
  return STATES.map((state) => {
    const mine = states.filter((each) => each.state === state)
    const pictures = mine.filter(({ seen }) => seen === 'picture')
    const rest = mine.filter(({ seen }) => seen !== 'picture')
    const why = [...new Set(rest.map((each) => `${each.seen === 'absent' ? 'the game has none' : `not seen at ${rest.filter((r) => r.why === each.why).map(({ size }) => size).join(', ')}`}. ${each.why}`))]
    return `- **${state}**: ${[pictures.length ? pictures.map(({ file }) => file).join(', ') : null, ...why].filter(Boolean).join('; ') || 'not seen'}`
  })
}

/** The screens outside play that nobody saw, in the "not checked" form. One the game does not have is not among them. */
export const statesNotSeen = (states) => states.filter(({ seen }) => seen === 'not seen').map(({ state, size, why }) => ({ what: `${size} ${state}`, why }))

const firstFew = (list, n) => `${list.slice(0, n).join(', ')}${list.length > n ? ', ...' : ''}`

/** The list as a person reads it. */
export function toMarkdown({ url, report, findings, unsure, notChecked, leftOut, byEye = [], states }, title = 'Quick check') {
  const checked = report.some((r) => !r.doubt)
  const nothing = unsure.length ? 'Nothing certain.' : !checked ? 'Nothing was checked.' : notChecked.length ? 'Nothing found in what was checked.' : 'Nothing found.'
  const lines = [`# ${title}`, '', url, '', findings.length ? `${findings.length} finding${findings.length > 1 ? 's' : ''}.` : nothing, '']
  const list = (faults) => faults.forEach((f, i) => {
    const where = ['cut-line', 'squeezed-picture', 'page-moved'].includes(f.check) ? f.where.join(', ') : firstFew(f.where, 4)
    lines.push(`${i + 1}. **${f.check}**: ${f.what}. Seen at ${f.where.length} step${f.where.length > 1 ? 's' : ''}: ${where}.`)
  })
  list(findings)
  if (unsure.length) {
    if (findings.length) lines.push('')
    lines.push('## Unsure', '', 'Seen only on screens this check may have affected. Look at each one in the game itself.', '')
    list(unsure)
  }
  const grouped = (heading, all) => {
    if (!all.length) return
    if (lines.at(-1)) lines.push('')
    lines.push(heading, '')
    const byReason = new Map()
    for (const { what, why } of all) byReason.set(why, [...(byReason.get(why) ?? []), what])
    for (const [why, items] of byReason) lines.push(`- ${firstFew(items, 6)}: ${why}`)
  }
  if (states === null) lines.push(...(lines.at(-1) ? [''] : []), 'The screens outside play were left out with --no-states.')
  if (states?.length) lines.push(...(lines.at(-1) ? [''] : []), '## Screens outside play', '', ...statesToMarkdown(states))
  grouped('## Not checked', notChecked)
  grouped('## Look at by eye', byEye)
  if (leftOut.length) {
    if (lines.at(-1)) lines.push('')
    lines.push(`Left out: ${leftOut.join(', ')}. Its part-way screens were not measured. Look at them in a capture.`)
  }
  return lines.join('\n')
}

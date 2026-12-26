// Turns what each screen showed into one list a person can work through.

/** Groups the same finding at several steps into one: [{ check, what, where }]. */
export function groupFindings(report) {
  const grouped = new Map()
  for (const r of report)
    for (const f of r.findings) {
      const k = `${f.check}|${f.what}`
      const g = grouped.get(k) ?? { ...f, where: [] }
      g.where.push(`${r.size} ${r.scenario}/${r.step}`)
      grouped.set(k, g)
    }
  // A control covering many others is one fault: "Guess covers 19 keys".
  const covers = new Map()
  for (const [k, g] of grouped) {
    const m = /^"(.+)" is under "(.+)"$/.exec(g.what) ?? /^"(.+)" and "(.+)" overlap by/.exec(g.what)
    if (!m || !['covered', 'overlap'].includes(g.check)) continue
    const top = m[2]
    const c = covers.get(top) ?? { check: 'covers', what: '', under: new Set(), where: new Set() }
    c.under.add(m[1])
    g.where.forEach((w) => c.where.add(w))
    covers.set(top, c)
    grouped.delete(k)
  }
  for (const [top, c] of covers) {
    const what = `"${top}" covers ${c.under.size} control${c.under.size > 1 ? 's' : ''} (${firstFew([...c.under], 6)})`
    grouped.set(`covers|${top}`, { check: 'covers', what, where: [...c.where] })
  }
  return [...grouped.values()].sort((a, b) => a.check.localeCompare(b.check))
}

/**
 * Splits the faults into { findings, unsure }. One seen only on screens this check
 * may have affected is unsure: the game may not have it.
 */
export function sortFindings(report) {
  const findings = groupFindings(report.filter((r) => !r.doubt))
  const sure = new Set(findings.map((f) => `${f.check}|${f.what}`))
  const unsure = groupFindings(report.filter((r) => r.doubt)).filter((f) => !sure.has(`${f.check}|${f.what}`))
  return { findings, unsure }
}

/** The same thing not checked at every size is said once. */
export const withoutRepeats = (notChecked) => [...new Map(notChecked.map((item) => [`${item.what}|${item.why}`, item])).values()]

const firstFew = (list, n) => `${list.slice(0, n).join(', ')}${list.length > n ? ', ...' : ''}`

/** The list as a person reads it. */
export function toMarkdown({ url, report, findings, unsure, notChecked, leftOut, byEye = [] }) {
  const checked = report.some((r) => !r.doubt)
  const nothing = unsure.length ? 'Nothing certain.' : !checked ? 'Nothing was checked.' : notChecked.length ? 'Nothing found in what was checked.' : 'Nothing found.'
  const lines = ['# Quick check', '', url, '', findings.length ? `${findings.length} finding${findings.length > 1 ? 's' : ''}.` : nothing, '']
  const list = (faults) => faults.forEach((f, i) => lines.push(`${i + 1}. **${f.check}**: ${f.what}. Seen at ${f.where.length} step${f.where.length > 1 ? 's' : ''}: ${firstFew(f.where, 4)}.`))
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
  grouped('## Not checked', notChecked)
  grouped('## Look at by eye', byEye)
  if (leftOut.length) {
    if (lines.at(-1)) lines.push('')
    lines.push(`Left out: ${leftOut.join(', ')}. Its part-way screens were not measured. Look at them in a capture.`)
  }
  return lines.join('\n')
}

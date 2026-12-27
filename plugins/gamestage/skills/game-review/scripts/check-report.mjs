#!/usr/bin/env node
// Refuses a review report whose Scores table is missing an area or gives no scores at all, or
// that scores U5 and does not say which screens outside play were seen.
// The areas come from reference/rubric.md, so the rubric stays the one list.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { isStarted, runCommand } from './lib/command.mjs'
import { STATES } from './lib/findings.mjs'

const RUBRIC = fileURLToPath(new URL('../reference/rubric.md', import.meta.url))

/** The rubric's areas, as ids: G1 to G9, then U1 to U8. */
export const rubricAreas = (text = readFileSync(RUBRIC, 'utf8')) =>
  [...text.matchAll(/^\| ([GU]\d+) [^|]+\|/gm)].map((m) => m[1])

/** What is wrong with a report, as sentences; empty when it passes. */
export function checkReport(report, areas = rubricAreas()) {
  const section = /^## Scores\s*$([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(report)?.[1]
  if (!section) return ['The report has no "## Scores" section. Score every area in reference/rubric.md.']
  const rows = new Map()
  for (const m of section.matchAll(/^\|\s*([GU]\d+)\b[^|]*\|([^|]*)\|([^|]*)\|/gm)) rows.set(m[1], { score: m[2].trim(), why: m[3].trim() })
  const problems = []
  const missing = areas.filter((area) => !rows.has(area))
  if (missing.length) problems.push(`The Scores table has no row for ${missing.join(', ')}. Read reference/rubric.md and give each area a row.`)
  let scored = 0
  for (const [area, { score, why }] of rows) {
    if (/^[0-5]\b/.test(score)) scored++
    else if (!/^not scored/i.test(score)) problems.push(`${area}: "${score}" is not a score. Write 0 to 5, or "Not scored" with the reason.`)
    else if (!why) problems.push(`${area} is not scored and gives no reason.`)
  }
  if (/^[0-5]\b/.test(rows.get('U5')?.score ?? '')) {
    const outside = /^## Screens outside play\s*$([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(report)?.[1] ?? ''
    const unsaid = STATES.filter((state) => !new RegExp(`^\\|\\s*${state}\\s*\\|\\s*[^|\\s<]`, 'm').test(outside))
    if (unsaid.length) problems.push(`U5 has a score, and "## Screens outside play" does not say whether these were seen: ${unsaid.join(', ')}. Give each a row with its picture, "none" or "not seen".`)
  }
  if (rows.size && !scored) problems.push('No area has a score. Score from what you played and captured, using reference/rubric.md.')
  return problems
}

export async function main(argv) {
  return runCommand(async () => {
    const [file] = argv
    if (!file || file === '--help' || file === '-h') {
      console.log('Usage: node scripts/check-report.mjs <report.md>\nExit 0 when every area in reference/rubric.md has a row, at least one is scored, and every screen outside play is accounted for. 1 when not.')
      return file ? 0 : 2
    }
    const problems = checkReport(readFileSync(file, 'utf8'))
    if (!problems.length) {
      console.log('Report passes: every area has a row, and every screen outside play is accounted for.')
      return 0
    }
    console.log(`Report refused. Fix these, then run the check again:\n${problems.map((p, i) => `${i + 1}. ${p}`).join('\n')}`)
    return 1
  })
}

if (isStarted(import.meta.url)) process.exitCode = await main(process.argv.slice(2))

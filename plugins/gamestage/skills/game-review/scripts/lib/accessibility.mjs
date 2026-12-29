// Measures a screen against WCAG 2.2 A and AA with axe-core. Its rules cover names,
// labels, contrast, roles and target size. They cannot show that a screen makes
// sense by keyboard or to a screen reader: a person still checks that.
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { isInside } from './paths.mjs'
import { globalPackages } from './playwright.mjs'

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

/** axe-core's script: AXE when it is set, else the global install, and never from inside the game. Null when there is none. */
export function axeSource(gameFolder, env = process.env) {
  try {
    const file = join(env.AXE ? resolve(env.AXE) : join(globalPackages(), 'axe-core'), 'axe.min.js')
    return gameFolder && isInside(gameFolder, file) ? null : readFileSync(file, 'utf8')
  } catch {
    return null
  }
}

/** One finding for each rule a screen breaks, naming the first parts that break it. */
export const accessibilityFindings = (violations) =>
  violations.map((v) => ({
    check: 'accessibility',
    what: `${v.help} (${v.id}): ${v.nodes.slice(0, 3).map((n) => n.html.replace(/\s+/g, ' ').slice(0, 90)).join('; ')}`,
    el: v.id,
  }))

/** What axe-core could not decide, such as contrast over a picture. A person looks at these. */
export const undecided = (incomplete) => [...new Set(incomplete.map((v) => `${v.help} (${v.id})`))]

/** Runs axe-core in the game's frame: { findings, unsure }. */
export async function checkAccessibility(frame, source) {
  if (!(await frame.evaluate(() => Boolean(globalThis.axe)))) await frame.evaluate(source)
  const { violations, incomplete } = await frame.evaluate(async (tags) => {
    const short = (list) => list.map(({ id, help, nodes }) => ({ id, help, nodes: nodes.map(({ html }) => ({ html })) }))
    const said = await globalThis.axe.run(document, { runOnly: tags })
    return { violations: short(said.violations), incomplete: short(said.incomplete) }
  }, TAGS)
  return { findings: accessibilityFindings(violations), unsure: undecided(incomplete) }
}

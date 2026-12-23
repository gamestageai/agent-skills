// Finds the moves for a kind of game by name.
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

/** The moves that come with this skill. */
export const MOVES_FOLDER = fileURLToPath(new URL('../../moves/', import.meta.url))

const namesIn = (folder) => readdirSync(folder).filter((file) => file.endsWith('.mjs')).map((file) => file.slice(0, -4))

/** The scenarios in <folder>/<name>.mjs, from the first folder that has it. */
export async function loadMoves(name, folders, { answer } = {}) {
  const folder = folders.find((each) => namesIn(each).includes(name))
  if (!folder) throw new Error(`No moves called "${name}". Choose one of: ${folders.flatMap(namesIn).sort().join(', ')}.`)
  return readScenarios(await import(pathToFileURL(join(folder, `${name}.mjs`)).href), { answer })
}

// The scenarios a moves module offers: `scenarios: [{ name, steps }]`, or the
// older `steps` list, which is one scenario called "play". Each scenario opens
// the game afresh, so a win and a loss never share a round. A module's
// `withAnswer` scenarios are added only when an answer was given.
export function readScenarios(mod, { answer } = {}) {
  const own = mod.scenarios ?? (mod.steps ?? mod.default ? [{ name: 'play', steps: mod.steps ?? mod.default }] : [])
  const list = answer && Array.isArray(own) && Array.isArray(mod.withAnswer) ? [...own, ...mod.withAnswer] : own
  if (!Array.isArray(list) || list.some((sc) => !sc.name || !Array.isArray(sc.steps) || sc.steps.some((st) => !st.name || typeof st.run !== 'function'))) {
    throw new Error('A moves module exports scenarios: [{ name, steps: [{ name, run }] }] or steps: [{ name, run }].')
  }
  return list
}

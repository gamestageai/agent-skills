// The folder a run writes to.
import { existsSync, mkdirSync, mkdtempSync, readdirSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { isInside } from './paths.mjs'

/** Makes the folder, and refuses one that would mix this run with other files. */
export function newOutputFolder(out, gameFolder) {
  if (!out) return mkdtempSync(join(tmpdir(), 'game-review-'))
  const folder = resolve(out)
  if (gameFolder && isInside(gameFolder, folder)) throw new Error(`--out ${out} is inside the game's folder. Choose a folder outside it.`)
  if (existsSync(folder) && (!statSync(folder).isDirectory() || readdirSync(folder).length)) {
    throw new Error(`--out ${out} already has something in it. Choose a new or empty folder.`)
  }
  mkdirSync(folder, { recursive: true })
  return folder
}

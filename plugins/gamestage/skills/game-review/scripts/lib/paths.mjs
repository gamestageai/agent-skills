// Whether a path stays inside a folder once its links are followed.
import { realpathSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'

// The last part of a path may not exist yet, so follow links as far as they go.
function followLinks(path) {
  const full = resolve(path)
  try {
    return realpathSync.native(full) // native also gives the real letter case, on a Mac or Windows
  } catch {
    return dirname(full) === full ? full : join(followLinks(dirname(full)), basename(full))
  }
}

export function isInside(folder, path) {
  const rest = relative(followLinks(folder), followLinks(path))
  return rest !== '..' && !rest.startsWith(`..${sep}`) && !isAbsolute(rest)
}

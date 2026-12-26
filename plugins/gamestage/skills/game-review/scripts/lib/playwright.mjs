// Finds Playwright and starts its browser.
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { NO_DIRECT_WEBRTC } from './network.mjs'
import { isInside } from './paths.mjs'

const require = createRequire(import.meta.url)

/** The folder of globally installed packages. */
export function globalPackages() {
  // Run beside Node, not in the working folder, whose .npmrc could point anywhere.
  // On Windows npm is a .cmd file, which Node runs only through a shell.
  return execFileSync('npm', ['root', '-g'], { cwd: dirname(process.execPath), encoding: 'utf8', shell: process.platform === 'win32', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
}

// PLAYWRIGHT when it is set, else the global install. Never a copy found near the
// skill or the working folder, and never from inside the game: the game could have
// put it there.
function loadPlaywright(gameFolder) {
  const given = process.env.PLAYWRIGHT
  try {
    const file = require.resolve(given ? resolve(given) : join(globalPackages(), 'playwright'))
    if (!gameFolder || !isInside(gameFolder, file)) return require(file)
  } catch {
    // Said below, with what to do about it.
  }
  if (given) throw new Error('PLAYWRIGHT is not the path of a Playwright package outside the game\'s folder.')
  throw new Error('Playwright is not installed globally. Run: npm install -g playwright && npx playwright install chromium')
}

// GAME_REVIEW_CHROME: the browser to start, in place of Playwright's own.
// GAME_REVIEW_PROXY: a proxy every request goes through, so a locked-down machine
// can keep the browser behind its allowlist. Loopback addresses skip it.
export function launchOptions({ served } = {}, env = process.env) {
  return {
    args: served ? NO_DIRECT_WEBRTC : [],
    ...(env.GAME_REVIEW_CHROME ? { executablePath: env.GAME_REVIEW_CHROME } : {}),
    ...(env.GAME_REVIEW_PROXY ? { proxy: { server: env.GAME_REVIEW_PROXY, bypass: '<-loopback>,127.0.0.1,localhost' } } : {}),
  }
}

/** Starts the browser, for a game at an address or for one served from its folder. */
export async function launchBrowser(gameFolder, target = {}) {
  const { chromium } = loadPlaywright(gameFolder)
  try {
    return await chromium.launch(launchOptions(target))
  } catch (error) {
    if (/Executable doesn't exist/.test(error.message)) throw new Error('Playwright has no browser yet. Run: npx playwright install chromium')
    throw error
  }
}

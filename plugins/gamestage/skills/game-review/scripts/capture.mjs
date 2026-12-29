#!/usr/bin/env node
// The capture: pictures and recordings of a game, for a person or a judge to look at.
//
//   node capture.mjs --url https://example.com/my-game/ --moves word_guess --answer PLANET
//   node capture.mjs --folder ./my-game/dist --widths 390x844
//
// For each size, with reduced motion off and on, it writes a PNG of the loading
// moment, a PNG of the first screen and a WebM of the first seconds. With --moves it
// also writes a PNG after each step and a short clip of it, which needs ffmpeg;
// without ffmpeg it keeps the whole recording instead.
//
// With --pictures-only it writes the PNGs alone, with reduced motion off: a reader of
// still pictures waits for no recording and no clip.
//
// manifest.json lists every capture, and in notChecked what could not be. Exits 0 when everything was captured, and 2
// when something could not be.
//
// Every play is a test player's, or it does not happen (lib/test-player.mjs).
//
// Playwright comes from the global install. To use another copy, set PLAYWRIGHT to
// the path of a Playwright package.

import { execFileSync } from 'node:child_process'
import { existsSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { checkLoaded, closeBrowser, gameFrame, openContext, openPage, recordingOf } from './lib/browser.mjs'
import { isStarted, runCommand } from './lib/command.mjs'
import { withoutRepeats } from './lib/findings.mjs'
import { MOVES_FOLDER, loadMoves } from './lib/moves.mjs'
import { SHARED_USAGE, parseOptions } from './lib/options.mjs'
import { newOutputFolder } from './lib/output.mjs'
import { resolveSizes } from './lib/placement.mjs'
import { plainText } from './lib/plain-text.mjs'
import { launchBrowser } from './lib/playwright.mjs'
import { waitForFirstScreen } from './lib/settle.mjs'
import { openTarget } from './lib/target.mjs'

const USAGE = `Usage: node capture.mjs (--url <url> | --folder <dir>) [options]
${SHARED_USAGE}
  --scenario <name>      capture only this scenario of the moves (repeatable)
  --pictures-only        only the pictures, at full motion: no recordings or clips
  --seconds <n>          length of the first recording (default 8)
  --widths 390x844,...   screen sizes (default: the placement in the folder's
                         gamestage.yaml, else 390x844,768x1024)`

export function parseCaptureOptions(argv) {
  const { scenario: scenarios = [], seconds = '8', ...options } = parseOptions(argv, { scenario: { type: 'string', multiple: true }, seconds: { type: 'string' }, 'pictures-only': { type: 'boolean' } })
  if (!(Number(seconds) > 0 && Number(seconds) <= 60)) throw new Error('--seconds must be more than 0 and at most 60.')
  if (scenarios.length && !options.moves && !options.help) throw new Error('--scenario chooses from the moves, so give --moves too.')
  return { ...options, scenarios, seconds: Number(seconds) }
}

async function chosenScenarios({ moves, scenarios: wanted, answer }, movesFolders) {
  if (!moves) return []
  const all = await loadMoves(moves, movesFolders, { answer })
  const unknown = wanted.find((name) => !all.some((scenario) => scenario.name === name))
  if (unknown) throw new Error(`No scenario "${unknown}" in ${moves}. Choose one of: ${all.map((scenario) => scenario.name).join(', ')}.`)
  return wanted.length ? all.filter((scenario) => wanted.includes(scenario.name)) : all
}

const FIRST_SCREEN = 'first screen'
export const MOTIONS = ['no-preference', 'reduce']

// Every play opens the page afresh, so one that never finishes loading is waited for once.
const LOAD_MS = 10_000
let neverLoads = false
// Null once it has loaded, or why it is captured as it was.
async function waitForLoad(page) {
  if (neverLoads) return (await page.evaluate(() => document.readyState === 'complete')) ? null : `Not waited for: the page had not finished loading in ${LOAD_MS / 1000} seconds before, so it was captured as it was.`
  return page.waitForLoadState('load', { timeout: LOAD_MS }).then(() => null, (error) => {
    if (error.name !== 'TimeoutError') throw error
    neverLoads = true
    return `The page did not finish loading in ${LOAD_MS / 1000} seconds, so it was captured as it was.`
  })
}

export function captureName(kind, size, motion, step) {
  const stem = [kind, `${size.width}`, motion === 'reduce' ? 'reduced' : 'motion', step].filter(Boolean).join('-')
  return `${stem}${kind === 'video' || kind === 'clip' ? '.webm' : '.png'}`
}

// Where a step sits in its scenario's recording, in seconds, with a short lead.
export function clipWindow(startMs, endMs, lead = 400) {
  return { start: Math.max(0, (startMs - lead) / 1000), end: Math.max(startMs, endMs) / 1000 }
}

function cutClip(source, target, { start, end }) {
  try {
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(start), '-to', String(end), '-i', source, '-an', target], { cwd: dirname(target), stdio: 'ignore' })
    return existsSync(target)
  } catch {
    return false
  }
}

export function buildManifest({ target, host, sizes, captures, notChecked = [], startedAt }) {
  return { version: 1, startedAt, target, host: host ?? null, sizes, captures, notChecked }
}

// Both calls to ffmpeg run in the output folder: Windows looks for a program in the
// working folder first, which could be the game's.
function findFfmpeg(out) {
  try {
    execFileSync('ffmpeg', ['-version'], { cwd: out, stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

// One size at one motion setting: how to open the game in it, photograph it, and
// say what could not be captured.
function setting({ browser, target, size, motion, out, record, notChecked, picturesOnly }) {
  const viewport = { width: size.width, height: size.height }
  const insets = size.insets && `:root{${Object.entries(size.insets).map(([k, v]) => `--gs-inset-${k}:${parseFloat(v) || 0}px`).join(';')}}`
  const base = { ...viewport, ...(size.edge ? { edge: size.edge } : {}), ...(size.insets ? { insets: size.insets } : {}), motion: motion === 'reduce' ? 'reduced' : 'full' }
  return {
    base,
    target,
    inFolder: (file) => join(out, file),
    fileName: (kind, step) => captureName(kind, size, motion, step),
    record,
    picturesOnly,
    skip: (what, why) => notChecked.push({ what: `${size.width}x${size.height} ${base.motion} motion, ${what}`, why }),
    async open(videoFolder) {
      const game = await openContext(browser, target, { viewport, deviceScaleFactor: 2, reducedMotion: motion, ...(picturesOnly ? {} : { recordVideo: { dir: join(out, videoFolder), size: viewport } }) })
      const openedAt = Date.now()
      const page = await game.context.newPage()
      if (insets) await page.addInitScript((css) => document.addEventListener('DOMContentLoaded', () => document.head.append(Object.assign(document.createElement('style'), { textContent: css }))), insets)
      return { ...game, page, openedAt }
    },
    async shoot(page, kind, step, label) {
      const file = captureName(kind, size, motion, step)
      await page.screenshot({ path: join(out, file) })
      return record({ file, kind, ...base, ...(step ? { step } : {}), label })
    },
    // Closes the game and returns its recording, which is only complete once it is
    // closed, or null when there is none.
    async close(game) {
      await game.close()
      notChecked.push(...game.blocked())
      return picturesOnly ? null : recordingOf(game.page)
    },
  }
}

// The loading moment, the first screen and a recording of the first seconds. Returns
// what stopped the play, or null.
async function captureOpening(at, seconds) {
  const game = await at.open('.video')
  const { page } = game
  try {
    await openPage(page, at.target.entry, { waitUntil: 'commit' })
    await page.waitForTimeout(150)
    await at.shoot(page, 'loading', null, 'Loading moment')
    const unloaded = await waitForLoad(page)
    if (unloaded) at.skip(FIRST_SCREEN, unloaded)
    const frame = await gameFrame(page, at.target.hosted)
    await checkLoaded(frame)
    const notReady = await waitForFirstScreen(page, frame)
    if (notReady) at.skip(FIRST_SCREEN, notReady)
    await at.shoot(page, 'first-screen', null, 'First screen')
    if (!at.picturesOnly) await page.waitForTimeout(Math.max(0, seconds * 1000 - (Date.now() - game.openedAt)))
    const doubt = game.whyNotJudged()
    if (doubt) at.skip(FIRST_SCREEN, doubt)
  } catch (error) {
    at.skip(FIRST_SCREEN, game.explain(error))
  }
  const recording = await at.close(game)
  if (recording) {
    const file = at.fileName('video')
    renameSync(recording, at.inFolder(file))
    at.record({ file, kind: 'video', ...at.base, label: `First ${seconds} seconds`, seconds })
  }
  return game.stopped()
}

// One scenario, opened afresh and recorded: a PNG after every step, and a short clip
// of the step cut from the recording. Returns what stopped the play, or null.
async function captureScenario(at, scenario, { folder, answer, hasFfmpeg }) {
  const videoFolder = `.video-${scenario.name}`
  const game = await at.open(videoFolder)
  const { page, context, openedAt } = game
  const { width, height, motion } = at.base
  const done = []
  try {
    await openPage(page, at.target.entry, { waitUntil: 'commit' })
    await waitForLoad(page)
    const frame = await gameFrame(page, at.target.hosted)
    await checkLoaded(frame)
    await page.waitForTimeout(1500)
    for (const [index, step] of scenario.steps.entries()) {
      const why = game.whyNotPlayed()
      if (why) {
        at.skip(scenario.name, why)
        break
      }
      let error = null
      const startMs = Date.now() - openedAt
      try {
        await step.run({ page, frame, context, width, height, motion, folder, answer })
        await page.waitForTimeout(step.settleMs ?? 600)
      } catch (e) {
        error = String(e.message ?? e).split('\n')[0]
      }
      const doubt = game.whyNotJudged()
      if (game.stopped()) error = game.explain()
      const endMs = Date.now() - openedAt
      const name = `${String(index + 1).padStart(2, '0')}-${step.name}`
      const capture = await at.shoot(page, 'move', scenario.name === 'play' ? name : `${scenario.name}-${name}`, step.label ?? step.name)
      capture.scenario = scenario.name
      capture.window = clipWindow(startMs, endMs)
      if (error) capture.error = error
      done.push(capture)
      if (error || doubt) at.skip(`${scenario.name}/${step.name}`, error ?? doubt)
      if (error) break
    }
  } catch (error) {
    at.skip(scenario.name, game.explain(error))
  }
  const recording = await at.close(game)
  for (const capture of done) {
    const clip = at.fileName('clip', capture.step)
    capture.clip = hasFfmpeg && recording && cutClip(recording, at.inFolder(clip), capture.window) ? clip : null
  }
  if (!hasFfmpeg && recording && done.length) {
    const whole = at.fileName('video', scenario.name)
    renameSync(recording, at.inFolder(whole))
    for (const capture of done) capture.video = whole
  }
  rmSync(at.inFolder(videoFolder), { recursive: true, force: true })
  return game.stopped()
}

/** Captures the game and writes manifest.json. Returns { manifest, notChecked, out }. */
export async function capture(options, movesFolders = [MOVES_FOLDER]) {
  const sizes = resolveSizes(options)
  const scenarios = await chosenScenarios(options, movesFolders)
  const captures = []
  const notChecked = []
  const startedAt = new Date().toISOString()
  const writeManifest = () => {
    const manifest = buildManifest({ target: options.url ?? options.folder, host: options.host, sizes, captures, notChecked: withoutRepeats(notChecked), startedAt })
    writeFileSync(join(out, 'manifest.json'), JSON.stringify(plainText(manifest), null, 2) + '\n')
    return manifest
  }
  const record = (entry) => {
    captures.push(entry)
    return entry
  }
  const target = await openTarget(options)
  let out
  try {
    out = newOutputFolder(options.out, options.folder)
    const picturesOnly = Boolean(options['pictures-only'])
    const hasFfmpeg = !picturesOnly && findFfmpeg(out)
    const browser = await launchBrowser(options.folder, target)
    try {
      let stopped = null
      // Saved after every part, so a run stopped for time keeps what it has.
      const run = async (at, what, part) => {
        // After a refused session the first screens can still be captured.
        if (stopped === 'time' || (stopped && what !== FIRST_SCREEN)) return at.skip(what, 'Not run: play had already been stopped.')
        try {
          stopped = (await part()) ?? stopped
        } catch (error) {
          at.skip(what, `Not run: ${error.message.split('\n')[0]}`)
        }
        writeManifest()
      }
      for (const size of sizes) {
        for (const motion of picturesOnly ? MOTIONS.slice(0, 1) : MOTIONS) {
          const at = setting({ browser, target, size, motion, out, record, notChecked, picturesOnly })
          await run(at, FIRST_SCREEN, () => captureOpening(at, options.seconds))
          for (const scenario of scenarios) await run(at, scenario.name, () => captureScenario(at, scenario, { ...options, hasFfmpeg }))
        }
      }
    } finally {
      await closeBrowser(browser)
    }
  } finally {
    target.close()
  }
  rmSync(join(out, '.video'), { recursive: true, force: true })
  return { manifest: writeManifest(), notChecked: plainText(withoutRepeats(notChecked)), out }
}

/** Runs the command. Returns its exit code. */
export const main = (argv, movesFolders) =>
  runCommand(async () => {
    const options = parseCaptureOptions(argv)
    if (options.help) {
      console.log(USAGE)
      return 0
    }
    const { manifest, notChecked, out } = await capture(options, movesFolders)
    console.log(`${manifest.captures.length} captures written to ${join(out, 'manifest.json')}`)
    for (const { what, why } of notChecked) console.log(`Not captured as it should be: ${what}: ${why}`)
    return notChecked.length ? 2 : 0
  })

if (isStarted(import.meta.url)) process.exitCode = await main(process.argv.slice(2))

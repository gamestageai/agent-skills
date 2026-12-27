#!/usr/bin/env node
// The screens outside play: loading, between rounds, after today's play, a slow or failed
// connection, a reload in the middle and a return visit.
//
//   node states.mjs --url https://example.com/my-game/ --widths 390x844,1280x720
//
// The quick check runs this too. On its own it is for a judge who needs the pictures.
// Writes states.json, states.md, a picture of each state, and one picture of them all at each size. Exits as the quick check does.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { closeBrowser } from './lib/browser.mjs'
import { isStarted, runCommand } from './lib/command.mjs'
import { sortFindings, statesNotSeen, toMarkdown, withoutRepeats } from './lib/findings.mjs'
import { MOVES_FOLDER, loadMoves } from './lib/moves.mjs'
import { SHARED_USAGE, parseOptions, parseSizes } from './lib/options.mjs'
import { newOutputFolder } from './lib/output.mjs'
import { plainText } from './lib/plain-text.mjs'
import { launchBrowser } from './lib/playwright.mjs'
import { outsidePlay } from './lib/states.mjs'
import { openTarget } from './lib/target.mjs'

const USAGE = `Usage: node states.mjs (--url <url> | --folder <dir>) [options]
${SHARED_USAGE}
  --widths 390x844,...   screen sizes (default: 390x844,1280x720)
  --reduced-motion       with reduced motion on`

/** Runs the command. Returns its exit code. */
export const main = (argv, movesFolders = [MOVES_FOLDER]) =>
  runCommand(async () => {
    const options = parseOptions(argv, { 'reduced-motion': { type: 'boolean' } })
    if (options.help) {
      console.log(USAGE)
      return 0
    }
    const scenarios = options.moves ? await loadMoves(options.moves, movesFolders, options) : []
    const target = await openTarget(options)
    try {
      const out = newOutputFolder(options.out, options.folder)
      const browser = await launchBrowser(options.folder, target)
      try {
        // Written after every state, so a run stopped for time still says what it saw.
        const save = ({ report, states, sheets, byEye }) => {
          const result = plainText({ url: options.url ?? options.folder, entry: target.entry, report, ...sortFindings(report), notChecked: statesNotSeen(states), byEye: withoutRepeats(byEye), leftOut: [], states, sheets })
          writeFileSync(join(out, 'states.json'), JSON.stringify(result, null, 2))
          return result
        }
        const result = save(await outsidePlay({ browser, target, sizes: options.sizes ?? parseSizes('390x844,1280x720'), scenarios, options, out, save }))
        const text = toMarkdown(result, 'Screens outside play')
        writeFileSync(join(out, 'states.md'), `${text}\n`)
        console.log(`${text}\n\nWritten to ${out}`)
        return result.findings.length ? 1 : result.notChecked.length || result.unsure.length ? 2 : 0
      } finally {
        await closeBrowser(browser)
      }
    } finally {
      target.close()
    }
  })

if (isStarted(import.meta.url)) process.exitCode = await main(process.argv.slice(2))

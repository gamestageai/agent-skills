// The command line options that the quick check and the capture share.
import { parseArgs } from 'node:util'

const SHARED = {
  url: { type: 'string' },
  folder: { type: 'string' },
  host: { type: 'string' },
  'host-query': { type: 'string', multiple: true },
  moves: { type: 'string' },
  answer: { type: 'string' },
  widths: { type: 'string' },
  out: { type: 'string' },
  help: { type: 'boolean', short: 'h' },
}

export const SHARED_USAGE = `  --url <url>            a game that is already running, deployed or local
  --folder <dir>         the game's folder. Without --url it is served from here, so
                         it needs a built index.html. With --url it only gives the
                         practice answer and, to a capture, the placement
  --host <file|url>      a host page; the game loads inside it as ?game=<game url>
  --host-query k=v       extra query for the host page (repeatable)
  --moves <name>         how to play, for example word_guess. Without it only the
                         first screen is seen
  --answer <text>        the round's answer, for moves that need it
  --out <dir>            a new or empty folder (default: a new temporary folder)`

export function parseSizes(text) {
  return String(text)
    .split(',')
    .map((part) => {
      const m = /^(\d{2,5})x(\d{2,5})$/.exec(part.trim())
      if (!m) throw new Error(`Bad size "${part}". Use WIDTHxHEIGHT, for example 390x844.`)
      return { width: Number(m[1]), height: Number(m[2]) }
    })
}

/** Reads the shared options and a command's own, in node:util's parseArgs form. */
export function parseOptions(argv, own = {}) {
  let values
  try {
    values = parseArgs({ args: argv, options: { ...SHARED, ...own } }).values
  } catch (error) {
    throw new Error(`${error.message.split('. To specify')[0]}\nRun with --help to see the options.`)
  }
  const { widths, 'host-query': hostQuery = [], ...options } = values
  if (options.help) return options
  if (!options.url && !options.folder) throw new Error('Give --url or --folder. Run with --help to see the options.')
  if (hostQuery.some((pair) => !pair.includes('='))) throw new Error('--host-query takes key=value.')
  return { ...options, hostQuery, ...(widths ? { sizes: parseSizes(widths) } : {}) }
}

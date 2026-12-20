// Moves for a word guess game. Used with --moves word_guess.
//
// The board is [data-guess="word"] with data-length. The keys are data-key="A"
// to "Z", "enter" and "delete", or none when the phone's own keyboard types.
//
// Four scenarios, each opened on a fresh page so they never share a round:
//   play     typing, a refused short row, two wrong guesses
//   win      one wrong guess, then the answer
//   loss     every guess wrong, to the end of the round
//   offline  the network drops, then a guess is sent
//
// The row length is read from the board, never assumed. The answer comes from
// --answer, or from `answer:` in <game folder>/practice/round.yaml (the round
// `gamestage dev` plays). Without one the win scenario's second step
// fails and says so. After every submit a step waits for the tile flip to end,
// so the next capture is never taken mid-animation.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

// The game is a Frame inside a host page, and the Page itself without one.
const pageOf = (frame) => (typeof frame.page === 'function' ? frame.page() : frame)

const BOARD = '[data-guess="word"]'
const FLIP_TAIL_MS = 300

// Surnames by length for wrong guesses; any other length falls back to a rotated alphabet.
const WRONG = {
  4: ['BELL', 'COOK', 'ROSE', 'MACK'],
  5: ['BROWN', 'HURTS', 'JONES', 'ALLEN', 'MOORE', 'SMITH'],
  6: ['BURROW', 'JACOBS', 'WATSON', 'MURRAY', 'LAMBER', 'DIXONS'],
  7: ['PATRICK', 'JACKSON', 'WILLIAM', 'HARRISO', 'MORRISS', 'ROBINSO'],
  8: ['JEFFERSO', 'BRADSHAW', 'THOMPSON', 'ROBINSON', 'MITCHELL', 'HARRISON'],
}
export function wrongWord(length, n, answer = '') {
  const pool = (WRONG[length] ?? []).filter((w) => w.length === length && w !== String(answer).toUpperCase())
  if (pool.length) return pool[n % pool.length]
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  return Array.from({ length }, (_, i) => alphabet[(n * 5 + i * 3) % 26]).join('')
}

// Distinct wrong guesses, so none is refused as a repeat: the surnames first,
// then rotated-alphabet fillers.
export function wrongWords(length, count, answer = '') {
  const words = (WRONG[length] ?? []).filter((w) => w.length === length && w !== String(answer).toUpperCase())
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  for (let n = 0; words.length < count; n++) {
    const filler = Array.from({ length }, (_, i) => alphabet[(n * 5 + i * 3 + 1) % 26]).join('')
    if (!words.includes(filler) && filler !== String(answer).toUpperCase()) words.push(filler)
  }
  return words.slice(0, count)
}

export async function rowLength(frame) {
  const n = Number(await frame.getAttribute(BOARD, 'data-length', { timeout: 15000 }))
  if (!(n > 0)) throw new Error('The board has no data-length: is the word guess board on screen?')
  return n
}

// Rows are what the board draws for each guess allowed: committed rows carry
// data-move (the contract `gamestage verify` plays against), a starter app's own
// rows are .wg-row, the format's reference page uses .row, and Gamestage UI's
// WordBoard marks every row, empty ones included, with data-gs-part="row".
export async function rowCount(frame) {
  const ROW = '.wg-row, .row, [data-move], [data-gs-part="row"]'
  const n = await frame.locator(ROW.split(', ').map((r) => `${BOARD} ${r}`).join(', ')).evaluateAll((els, row) => new Set(els.map((el) => el.closest(row))).size, ROW)
  if (!(n > 0)) throw new Error('Could not count the board rows (.wg-row, .row, data-move or data-gs-part="row").')
  return n
}

// The round is over when the page says so. Accepted signals, in order: a
// data-outcome of won or lost, data-finished, a
// `finished` class on the page's main element or root (the format's reference
// page), or the keyboard hidden. Only the first can tell won from lost, so a
// step that expects an outcome checks it where the page gives one. A step that
// expects an end fails loudly if none of them is present, so no capture is
// labelled an end it did not reach.
export async function expectFinished(frame, outcome) {
  const reached = await frame
    .waitForFunction((want) => {
      const marked = [...document.querySelectorAll('[data-outcome]')].find((el) => ['won', 'lost'].includes(el.getAttribute('data-outcome')))
      if (marked) return want ? marked.getAttribute('data-outcome') === want : true
      if (document.querySelector('[data-finished], main.finished, .finished')) return true
      const keyboard = document.querySelector('.wg-keyboard, #keyboard, [data-keyboard]')
      return Boolean(keyboard && (keyboard.hidden || getComputedStyle(keyboard).display === 'none'))
    }, outcome, { timeout: 4000 })
    .then(() => true, () => false)
  if (!reached) throw new Error(`The round did not finish${outcome ? ` as ${outcome}` : ''}: the board is still open.`)
}

export async function waitForFlip(frame, timeout = 6000) {
  await frame.waitForFunction(
    () =>
      // A page may leave data-flip on the latest row after the flip ends, so only
      // the animations count.
      document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity),
    null,
    { timeout },
  )
  await frame.waitForTimeout(FLIP_TAIL_MS)
}

// A board with on-screen keys is played by clicking them. A board that uses the
// phone's own keyboard (Gamestage UI's WordBoard keyboard="system") draws no
// [data-key] buttons, so the moves type with the real keyboard into the board's
// input instead, the way a phone does.
const INPUT = '[data-guess="word"] input, input.gs-word-board__input, input[inputmode="text"]'
const hasKeys = async (frame) => (await frame.locator('[data-key]').count()) > 0
const focusInput = async (frame) => {
  await frame.locator(INPUT).first().focus({ timeout: 5000 })
}
const KEYS = { enter: 'Enter', delete: 'Backspace' }
// One press of a named key ("enter" or "delete"). { force } is for a key the page may have disabled.
const press = async (frame, name, options = {}) => {
  if (await hasKeys(frame)) return frame.click(`[data-key="${name}"]`, options)
  await focusInput(frame)
  return pageOf(frame).keyboard.press(KEYS[name])
}
const type = async (frame, word) => {
  if (await hasKeys(frame)) {
    for (const letter of word.toUpperCase()) await frame.click(`[data-key="${letter}"]`)
    return
  }
  await focusInput(frame)
  await pageOf(frame).keyboard.type(word.toUpperCase(), { delay: 20 })
}
const submit = async (frame, word) => {
  await type(frame, word)
  await press(frame, 'enter')
  await waitForFlip(frame)
}

export function roundAnswer({ answer, folder } = {}) {
  if (answer) return String(answer).toUpperCase()
  const file = folder ? join(folder, 'practice', 'round.yaml') : null
  if (!file || !existsSync(file)) return null
  const m = /^\s*answer\s*:\s*["']?([A-Za-z]+)["']?\s*$/m.exec(readFileSync(file, 'utf8'))
  return m ? m[1].toUpperCase() : null
}

// A step is run with { frame, context, answer, folder }: the answer is read when it runs.
const needsAnswer = (fn) => (args) => fn(args, roundAnswer({ answer: args.answer, folder: args.folder }))

const play = [
  { name: 'empty-board', label: 'Empty board, nothing typed', run: async ({ frame }) => { await rowLength(frame) } },
  { name: 'typing', label: 'Three letters typed', run: async ({ frame }) => type(frame, wrongWord(await rowLength(frame), 0).slice(0, 3)) },
  { name: 'short-row', label: 'Enter on a short row is refused', run: ({ frame }) => press(frame, 'enter', { force: true }) },
  {
    name: 'wrong-guess',
    label: 'A full wrong guess unlocks a clue',
    run: needsAnswer(async ({ frame }, answer) => {
      for (let i = 0; i < 3; i++) await press(frame, 'delete')
      await submit(frame, wrongWord(await rowLength(frame), 0, answer ?? ''))
    }),
  },
  {
    name: 'second-wrong',
    label: 'A second wrong guess',
    settleMs: 900,
    run: needsAnswer(async ({ frame }, answer) => submit(frame, wrongWord(await rowLength(frame), 1, answer ?? ''))),
  },
]

const win = {
  name: 'win',
  steps: [
    { name: 'one-wrong', label: 'One wrong guess before the answer', run: needsAnswer(async ({ frame }, answer) => submit(frame, wrongWord(await rowLength(frame), 2, answer ?? ''))) },
    {
      name: 'answer-typed',
      label: 'The answer typed, not yet sent',
      run: needsAnswer(async ({ frame }, answer) => {
        if (!answer) throw new Error('No answer: pass --answer or keep practice/round.yaml in the game folder.')
        await type(frame, answer)
      }),
    },
    { name: 'finish', label: 'The right answer finishes the round', settleMs: 1800, run: async ({ frame }) => { await press(frame, 'enter'); await waitForFlip(frame); await expectFinished(frame, 'won') } },
  ],
}

let lastWord = null
const loss = {
  name: 'loss',
  steps: [
    {
      name: 'last-guess',
      label: 'Every guess but the last is wrong',
      run: needsAnswer(async ({ frame }, answer) => {
        const length = await rowLength(frame)
        const rows = await rowCount(frame)
        const words = wrongWords(length, rows, answer ?? '')
        for (const word of words.slice(0, rows - 1)) await submit(frame, word)
        // Kept for the next step, which plays the one word not yet used.
        lastWord = words[rows - 1]
      }),
    },
    {
      name: 'finish',
      label: 'The last guess is wrong: the round is lost',
      settleMs: 1800,
      run: async ({ frame }) => {
        await submit(frame, lastWord ?? wrongWords(await rowLength(frame), 1)[0])
        await expectFinished(frame, 'lost')
      },
    },
  ],
}

const offline = {
  name: 'offline',
  steps: [
    { name: 'word-typed', label: 'A full word typed while online', run: async ({ frame }) => type(frame, wrongWord(await rowLength(frame), 3)) },
    {
      name: 'sent-offline',
      label: 'The network drops and the guess is sent',
      settleMs: 1500,
      run: async ({ context, frame }) => {
        await context.setOffline(true)
        await press(frame, 'enter')
      },
    },
    { name: 'back-online', label: 'The network returns', settleMs: 1500, run: ({ context }) => context.setOffline(false) },
  ],
}

export const scenarios = [{ name: 'play', steps: play }, win, loss, offline]

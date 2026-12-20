// Moves for a player search game (Gamestage UI's PlayerSearch: a combobox the
// fan types into with the phone's own keyboard, and a list of options to pick).
// Used with --moves player_guess --answer "<player name>".
//
// Four scenarios, each on a fresh page so they never share a round:
//   play     two letters typed, a wrong pick, a second wrong pick
//   win      one wrong pick, then the answer
//   loss     wrong picks to the end of the round
//   offline  the network drops, then a pick is sent
//
// Everything is found by role, never by class: the field is role="combobox"
// (or the first text input), the suggestions are role="option". A wrong pick is
// the first suggestion that is not the answer. The answer is a name from
// --answer or PLAYER_GUESS_ANSWER; without one the win scenario fails and says so.

const pageOf = (frame) => (typeof frame.page === 'function' ? frame.page() : frame)
const FIELD = '[role="combobox"], input[type="search"], input[type="text"]'
const OPTION = '[role="option"]'
// Common first-name starts, so a search always returns somebody.
const PROBES = ['Jo', 'Ma', 'Ch', 'Da', 'Ja', 'Mi', 'Br', 'Ty']
const used = new Set()
let dismissedOnce = false

const field = (frame) => frame.locator(FIELD).first()

// A first visit opens How to play over the game. Close it
// the way a fan would, with its Skip or Play button, before playing.
async function dismissHowTo(frame) {
  const close = frame.getByRole('button', { name: /^(skip|play|let's play|start|got it)$/i }).first()
  // The intro holds its logo for two seconds and How to play opens after it, so
  // wait for it rather than checking once.
  if (!dismissedOnce) await close.waitFor({ state: 'visible', timeout: 6000 }).catch(() => {})
  dismissedOnce = true
  if (await close.isVisible().catch(() => false)) {
    await close.click()
    await settle(frame, 400)
  }
}

async function settle(frame, ms = 600) {
  await frame
    .waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity), null, { timeout: 5000 })
    .catch(() => {})
  await frame.waitForTimeout(ms)
}

async function typeIn(frame, text) {
  await dismissHowTo(frame)
  const input = field(frame)
  await input.click({ timeout: 15000 })
  await input.fill('')
  await pageOf(frame).keyboard.type(text, { delay: 40 })
  await frame.waitForTimeout(300)
}

const norm = (s) => String(s ?? '').toLowerCase().replace(/\s+/g, ' ').trim()

// beforeClick runs once a suggestion is chosen and before it is pressed: the
// offline scenario drops the network there, so the list is fetched online and
// the pick itself is what goes out offline.
async function pickWrong(frame, answer, beforeClick) {
  for (const probe of PROBES) {
    await typeIn(frame, probe)
    const options = frame.locator(OPTION)
    const n = await options.count()
    for (let i = 0; i < n; i++) {
      const text = norm(await options.nth(i).innerText())
      if (!text || used.has(text) || (answer && text.includes(norm(answer)))) continue
      if ((await options.nth(i).getAttribute('aria-disabled')) === 'true') continue
      used.add(text)
      if (beforeClick) await beforeClick()
      await options.nth(i).click()
      await settle(frame)
      return text
    }
  }
  throw new Error('No suggestion to pick: typing a first-name start showed no role="option" that is not the answer.')
}

async function pickAnswer(frame, answer) {
  if (!answer) throw new Error('No answer: pass --answer "<player name>".')
  await typeIn(frame, String(answer).trim())
  // The whole name, so one player never picks another with the same surname.
  const escaped = String(answer).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')
  const option = frame.locator(OPTION).filter({ hasText: new RegExp(escaped, 'i') }).first()
  await option.click({ timeout: 5000 })
  await settle(frame, 1200)
}

// The round is over when the page says so: a data-outcome of won or lost,
// data-finished, a `finished` class, or the search field gone. Only the first can
// tell won from lost. Called only after a pick, so the field was there before.
export async function expectFinished(frame, outcome) {
  const reached = await frame
    .waitForFunction(([want, fieldSelector]) => {
      const marked = [...document.querySelectorAll('[data-outcome]')].find((el) => ['won', 'lost'].includes(el.getAttribute('data-outcome')))
      if (marked) return want ? marked.getAttribute('data-outcome') === want : true
      if (document.querySelector('[data-finished], main.finished, .finished')) return true
      return ![...document.querySelectorAll(fieldSelector)].some((el) => el.checkVisibility())
    }, [outcome, FIELD], { timeout: 6000 })
    .then(() => true, () => false)
  if (!reached) throw new Error(`The round did not finish${outcome ? ` as ${outcome}` : ''}: the search field is still there, with no data-outcome or data-finished.`)
}

const answerOf = (args) => args.answer ?? process.env.PLAYER_GUESS_ANSWER ?? null

export const scenarios = [
  {
    name: 'play',
    steps: [
      { name: 'first-screen', label: 'First screen, nothing typed', run: async ({ frame }) => { dismissedOnce = false; await field(frame).waitFor({ timeout: 15000 }) } },
      { name: 'typing', label: 'Two letters typed: suggestions show', run: async ({ frame }) => typeIn(frame, 'Jo') },
      { name: 'wrong-guess', label: 'A wrong pick: marks and a sharper photo', run: async (args) => { used.clear(); await pickWrong(args.frame, answerOf(args)) } },
      { name: 'second-wrong', label: 'A second wrong pick', settleMs: 900, run: async (args) => pickWrong(args.frame, answerOf(args)) },
    ],
  },
  {
    name: 'win',
    steps: [
      { name: 'one-wrong', label: 'One wrong pick before the answer', run: async (args) => { used.clear(); dismissedOnce = false; await pickWrong(args.frame, answerOf(args)) } },
      { name: 'finish', label: 'The right pick finishes the round', settleMs: 1800, run: async (args) => { await pickAnswer(args.frame, answerOf(args)); await expectFinished(args.frame, 'won') } },
    ],
  },
  {
    name: 'loss',
    steps: [
      {
        name: 'finish',
        label: 'Every pick wrong: the round is lost',
        settleMs: 1800,
        run: async (args) => {
          used.clear()
          dismissedOnce = false
          for (let i = 0; i < 6; i++) {
            const done = await args.frame.locator('[data-outcome="lost"], [data-finished]').count()
            if (done || !(await field(args.frame).isVisible())) break
            await pickWrong(args.frame, answerOf(args))
          }
          await expectFinished(args.frame, 'lost')
        },
      },
    ],
  },
  {
    name: 'offline',
    steps: [
      { name: 'offline-pick', label: 'The network drops, then a pick is sent', settleMs: 1500, run: async (args) => { used.clear(); dismissedOnce = false; await pickWrong(args.frame, answerOf(args), () => args.context.setOffline(true)) } },
    ],
  },
]

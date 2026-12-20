// Moves for a quiz: one question at a time, a few answers each, then a result.
// Used with --moves quiz.
//
// Three scenarios, each on a fresh page so they never share a play:
//   play     the first screen, a nickname if one is asked for, an answer, a reload mid-quiz
//   finish   every question answered, the result, its end, the leaderboard
//   offline  the network drops, then an answer is sent
//
// Found by role, never by class: an answer is a radio, or a button with
// aria-pressed, and the next step is the last enabled button that is not one.
// It always picks the first answer, because the right ones never reach a page.

const ANSWER = '[role="radio"], button[aria-pressed]'
const MAX_QUESTIONS = 30

async function settle(frame, ms = 600) {
  await frame
    .waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity), null, { timeout: 5000 })
    .catch(() => {})
  await frame.waitForTimeout(ms)
}

const answers = (frame) => frame.locator(ANSWER).filter({ visible: true })
const nickname = (frame) => frame.getByRole('textbox').filter({ visible: true }).first()
const start = (frame) => frame.getByRole('button', { name: /start|play|continue/i }).filter({ visible: true }).first()

/**
 * From the first screen to a question, through a nickname if the quiz asks for one.
 * A press can take seconds to be answered, so it looks again after each one. A quiz
 * may refuse a nickname, even a harmless number, so each try gives a new one.
 */
async function toQuestion(frame) {
  const giveUpAt = Date.now() + 30_000
  while (!(await answers(frame).count())) {
    if (Date.now() > giveUpAt) throw new Error('No question came within 30 seconds of starting.')
    const name = nickname(frame)
    if (await name.isVisible()) await name.fill(`Test ${Date.now() % 10000}`, { timeout: 2000 }).catch(() => {})
    await start(frame).click({ timeout: 2000 }).catch(() => {})
    await settle(frame, 900)
  }
}

async function answer(frame) {
  await answers(frame).first().click({ timeout: 10000 })
  await settle(frame, 900)
}

/** Next, or the last question's way to the score. False when there is no question left. */
async function next(frame) {
  await frame.getByRole('button', { name: /next|score|finish|result/i }).filter({ visible: true }).last().click({ timeout: 10000 })
  await settle(frame, 900)
  return (await answers(frame).count()) > 0
}

export const scenarios = [
  {
    name: 'play',
    steps: [
      { name: 'first-screen', label: 'First screen', run: async ({ frame }) => start(frame).waitFor({ timeout: 15000 }) },
      { name: 'question', label: 'The first question', run: async ({ frame }) => toQuestion(frame) },
      { name: 'answered', label: 'An answer picked and marked', run: async ({ frame }) => answer(frame) },
      { name: 'second-question', label: 'The second question', run: async ({ frame }) => void (await next(frame)) },
      {
        name: 'reload',
        label: 'Reloaded on the second question, then carried on',
        run: async ({ frame }) => {
          await frame.evaluate(() => location.reload())
          await frame.waitForTimeout(3000)
          await toQuestion(frame)
        },
      },
    ],
  },
  {
    name: 'finish',
    steps: [
      {
        name: 'finish',
        label: 'Every question answered: the result',
        settleMs: 1800,
        run: async ({ frame }) => {
          await toQuestion(frame)
          for (let i = 0; i < MAX_QUESTIONS; i++) {
            await answer(frame)
            if (!(await next(frame))) return
          }
          throw new Error(`Still on a question after ${MAX_QUESTIONS}.`)
        },
      },
      {
        name: 'result-end',
        label: 'The end of the result, scrolled',
        run: async ({ frame }) =>
          frame.evaluate(() => {
            for (const one of document.querySelectorAll('*')) if (one === document.scrollingElement || /auto|scroll/.test(getComputedStyle(one).overflowY)) one.scrollTop = one.scrollHeight
          }),
      },
      { name: 'leaderboard', label: 'The leaderboard', run: async ({ frame }) => frame.getByRole('button', { name: /leaderboard/i }).filter({ visible: true }).first().click({ timeout: 5000 }) },
    ],
  },
  {
    name: 'offline',
    steps: [
      {
        name: 'offline-answer',
        label: 'The network drops, then an answer is sent',
        settleMs: 1500,
        run: async ({ frame, context }) => {
          await toQuestion(frame)
          await context.setOffline(true)
          await answer(frame)
        },
      },
    ],
  },
]

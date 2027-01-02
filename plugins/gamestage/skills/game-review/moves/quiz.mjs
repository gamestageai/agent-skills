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
// The right answers never reach the page. Varying the pick on the way to the
// finish gives a better chance of seeing both right and wrong feedback.
//
// Given the questions with --answer, as the JSON of a practice quiz's questions
// ([{ "question", "options": [...], "answer": "a" }]), two more scenarios play to
// a known result. Each answer is picked by its words:
//   win      every answer right, to the result
//   loss     the first answer wrong and the rest right, to the result
// The result must show how many were right, or the points, or the step fails:
// "N of M" must have the right N, and a bare number must be new on the result.

import { rejectButton } from '../scripts/lib/start.mjs'

const ANSWER = '[role="radio"], button[aria-pressed]'
const MAX_QUESTIONS = 30
const ONWARD = /next|continue|score|finish|result/i

async function settle(frame, ms = 600) {
  await frame
    .waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity), null, { timeout: 5000 })
    .catch(() => {})
  await frame.waitForTimeout(ms)
}

const answers = (frame) => frame.locator(ANSWER).filter({ visible: true })
const nickname = (frame) => frame.getByRole('textbox').filter({ visible: true }).first()
// Never "How to play", which can stand before Start.
const start = (frame) => frame.getByRole('button', { name: /^(?!how\b).*(start|play|continue)/i }).filter({ visible: true }).first()

/** Said when the loading screen is still over the game, because the page under it can look finished to a script. */
async function coveredBy(frame) {
  const covers = await frame.evaluate(() => (document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest('.gs-boot') ? document.querySelectorAll('.gs-boot').length : 0)).catch(() => 0)
  if (!covers) return ''
  return ` The loading screen (.gs-boot) still covers the game${covers > 1 ? `, and the page has ${covers} of them: Gamestage lifts one, so the one in index.html must be as gamestage create wrote it` : ': call window.gamestageReady() once the first question can be played'}.`
}

/**
 * From the first screen to a question, through a nickname if the quiz asks for one.
 * A press can take seconds to be answered, so it looks again after each one. A quiz
 * may refuse a nickname, even a harmless number, so each try gives a new one.
 */
async function toQuestion(frame) {
  const giveUpAt = Date.now() + 30_000
  for (;;) {
    const count = await answers(frame).count()
    if (count) return count
    if (Date.now() > giveUpAt) throw new Error(`No question came within 30 seconds of starting.${await coveredBy(frame)}`)
    // The privacy notice can lie over Start, and it opens on a first visit only.
    const reject = rejectButton(frame)
    if (await reject.isVisible()) await reject.click({ timeout: 2000 }).catch(() => {})
    const name = nickname(frame)
    if (await name.isVisible()) await name.fill(`Test ${Date.now() % 10000}`, { timeout: 2000 }).catch(() => {})
    await start(frame).click({ timeout: 2000 }).catch(() => {})
    await settle(frame, 900)
  }
}

async function answer(frame, look, { chosen = answers(frame).first(), step, showPick = false } = {}) {
  const marked = await look?.pressing?.(chosen, step)
  await chosen.click({ timeout: 10000 })
  await settle(frame, 900)
  await marked?.()

  // A quiz that sends a pick at once may be on its result by now, and that screen's buttons are not for sending.
  if (!(await answers(frame).count())) return
  // Choice draws a send button of its own, "Lock it in", when the game gives it none.
  const main = frame.locator('[data-gs-part="commit"], [data-gs-main], .gs-game-screen__foot button').filter({ visible: true }).last()
  if (!(await main.isVisible()) || ONWARD.test(await main.innerText())) return
  if (showPick) await look?.('picked')
  const sent = await look?.pressing?.(main, step)
  // A click waits for the button to be ready: a game can hold the first one until the server has opened the round.
  await main.click({ timeout: 5000 }).catch(() => {})
  await settle(frame, 900)
  await sent?.()
}

async function next(frame, look) {
  const on = frame.getByRole('button', { name: ONWARD }).filter({ visible: true }).last()
  // A quiz may move on by itself once a pick is sent, and then there is nothing to press.
  if (await on.waitFor({ timeout: 4000 }).then(() => true, () => false)) {
    if (look?.next && await on.isEnabled()) await look.next(on)
    else await on.click({ timeout: 10000 })
  }
  await settle(frame, 900)
  return answers(frame).count()
}

/** The questions given with --answer. Null when none were given. */
export function questionsOf({ answer } = {}) {
  if (answer === undefined || answer === null || answer === '') return null
  let list = null
  try {
    list = JSON.parse(answer)
  } catch {
    // Said below.
  }
  const ok = Array.isArray(list) && list.length > 0 && list.every((q) => q && typeof q.question === 'string' && Array.isArray(q.options) && q.options.length > 1 && rightOption(q) !== undefined)
  if (!ok) throw new Error('--answer for a quiz is the JSON of its questions: [{ "question", "options": [...], "answer": "a" }].')
  return list
}

const rightOption = (q) => q.options['abcdefgh'.indexOf(String(q.answer).toLowerCase())]
const wrongOption = (q) => q.options.find((o) => o !== rightOption(q))
const norm = (text) => String(text ?? '').normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()

/** True when an answer's words are this option's: a letter, a number or a tick may sit beside them. */
export function saysOption(said, option) {
  const a = norm(said)
  const b = norm(option)
  return a === b || (b.length > 0 && a.length - b.length <= 4 && (a.endsWith(b) || a.startsWith(b)))
}

/** The question on screen now, from the list, or undefined. */
async function shownQuestion(frame, list, done) {
  const text = norm(await frame.evaluate(() => document.body.innerText))
  return list.find((q, i) => !done.has(i) && text.includes(norm(q.question)))
}

// Runs in the page. The answers that belong to the question with these words: those in
// the smallest box holding both its words and an answer. Two questions on one page may
// share an option (2024 for both), so a match anywhere on the page is not enough.
function groupOf({ question, selector }) {
  const norm = (text) => String(text ?? '').normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()
  const all = [...document.querySelectorAll(selector)]
  const want = norm(question)
  let best = null
  for (const el of document.querySelectorAll('body *')) {
    if (!norm(el.innerText).includes(want) || !all.some((a) => el.contains(a))) continue
    if (!best || best.contains(el)) best = el
  }
  return best ? all.map((a, i) => (best.contains(a) ? i : -1)).filter((i) => i >= 0) : []
}

/** The choice to press for `option` in question `q`: in the question's own group, and still usable. */
async function choiceFor(frame, q, option) {
  const everyAnswer = frame.locator(ANSWER)
  const inGroup = await frame.evaluate(groupOf, { question: q.question, selector: ANSWER })
  const indexes = inGroup.length ? inGroup : [...Array(await everyAnswer.count()).keys()]
  let locked = null
  for (const i of indexes) {
    const one = everyAnswer.nth(i)
    if (!(await one.isVisible()) || !saysOption(await one.innerText(), option)) continue
    if (await one.isEnabled() && (await one.getAttribute('aria-disabled')) !== 'true') return one
    locked ??= one
  }
  return locked
}

/** Presses the way on from a screen with no answers on it, if it has one. */
async function onward(frame) {
  const button = frame.getByRole('button', { name: ONWARD }).filter({ visible: true }).last()
  if (await button.isEnabled({ timeout: 500 }).catch(() => false)) await button.click({ timeout: 2000 }).catch(() => {})
  await settle(frame, 600)
}

/** Answers every question with `pick`, then reaches the result and checks it shows the score. */
async function answerAll(frame, list, pick, look = async () => {}) {
  await toQuestion(frame)
  const done = new Set()
  // Every number the question pages show, so the result is never confirmed by one of them.
  const seen = new Set()
  while (done.size < list.length) {
    let q
    const giveUpAt = Date.now() + 15_000
    while (!(q = await shownQuestion(frame, list, done))) {
      if (Date.now() > giveUpAt) throw new Error(`None of the questions left to answer is on the page after ${done.size} answered.`)
      // A screen between questions ("Correct!", then Next) has no answers to pick.
      if (!(await answers(frame).count())) {
        await look.peek?.()
        await onward(frame)
      }
      await frame.waitForTimeout(500)
    }
    for (const n of (await frame.evaluate(() => document.body.innerText)).match(/\d+/g) ?? []) seen.add(n)
    if (done.size < 2) await look(`question ${done.size + 1}`)
    else await look.peek?.(`question ${done.size + 1}`)
    const i = list.indexOf(q)
    const option = pick(q, i)
    const chosen = await choiceFor(frame, q, option)
    if (!chosen) throw new Error(`The answer "${option}" is not among the choices for "${q.question}".`)
    await answer(frame, look, { chosen, step: `answer ${done.size + 1}` })
    done.add(i)
    // The first two answers and the question between them: enough to see a screen jump.
    if (done.size <= 2) await look(`answer ${done.size}`)
    else await look.peek?.(`answer ${done.size}`)
    // A quiz may move on by itself; otherwise press Next, or the way to the score.
    if (!(await shownQuestion(frame, list, done)) && (await answers(frame).count())) await next(frame).catch(() => {})
  }
  const right = list.filter((q, i) => pick(q, i) === rightOption(q))
  const want = { right: right.length, points: right.reduce((sum, q) => sum + (Number(q.points) || 10), 0), total: list.length, seen }
  const giveUpAt = Date.now() + 15_000
  for (;;) {
    const asking = await answers(frame).count()
    if (!asking && resultShows(await frame.evaluate(() => document.body.innerText), want)) return
    if (Date.now() > giveUpAt) throw new Error(`Every question was answered, and no result showed ${want.right} of ${want.total} right or ${want.points} points.`)
    // The last answer may also be followed by a screen of its own before the result.
    if (!asking) {
      await look.peek?.()
      await onward(frame)
    }
    await frame.waitForTimeout(500)
  }
}

/**
 * True when a result page's text shows the score the answers earned. Where it says
 * "N of M" or "N/M" with M the number of questions, every such N must be the number
 * right. Otherwise the number right, or the points, must be on the page and must not
 * be one the question pages already showed (a question number, a year in a question).
 */
export function resultShows(text, { right, points, total, seen = new Set() }) {
  const said = String(text)
  const outOf = [...said.matchAll(/(\d+)\s*(?:\/|of|out of)\s*(\d+)/gi)].filter((m) => Number(m[2]) === total)
  if (outOf.length) return outOf.every((m) => Number(m[1]) === right)
  const fresh = (said.match(/\d+/g) ?? []).filter((n) => !seen.has(n))
  return [right, points].map(String).some((n) => fresh.includes(n))
}

/** Only with --answer: played to a known result. */
export const withAnswer = [
  {
    name: 'win',
    steps: [{ name: 'finish', label: 'Every answer right: the result', settleMs: 1800, run: async ({ frame, answer, look }) => answerAll(frame, questionsOf({ answer }), (q) => rightOption(q), look) }],
  },
  {
    name: 'loss',
    steps: [{ name: 'finish', label: 'The first answer wrong: the result', settleMs: 1800, run: async ({ frame, answer, look }) => answerAll(frame, questionsOf({ answer }), (q, i) => (i ? rightOption(q) : wrongOption(q)), look) }],
  },
]

export const scenarios = [
  {
    name: 'play',
    steps: [
      { name: 'first-screen', label: 'First screen', run: async ({ frame }) => start(frame).waitFor({ timeout: 15000 }) },
      { name: 'question', label: 'The first question', run: async ({ frame }) => toQuestion(frame) },
      { name: 'answered', label: 'An answer picked and marked', run: async ({ frame, look }) => answer(frame, look) },
      { name: 'second-question', label: 'The second question', run: async ({ frame, look }) => void (await next(frame, look)) },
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
        run: async ({ frame, look }) => {
          let count = await toQuestion(frame)
          for (let i = 0; i < MAX_QUESTIONS; i++) {
            await look?.peek?.(`question ${i + 1}`)
            const chosen = answers(frame).nth(i % count)
            const step = `answer ${i + 1}`
            await answer(frame, look, { chosen, step, showPick: i === 0 })
            await look?.peek?.(step)
            count = await next(frame)
            if (!count) return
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

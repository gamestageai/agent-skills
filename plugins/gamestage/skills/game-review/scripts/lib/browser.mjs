// Opens a game in the browser, and limits how long one play may take.
import { blockWrites, refuseAll, sendFromNode } from './network.mjs'
import { requireTestPlayer } from './test-player.mjs'

const LOAD_MS = 15_000
// One play: opening the game and every step. A long draft takes about two minutes.
const PLAY_MS = 180_000
const TOO_LONG = 'The play took longer than 3 minutes, so it was stopped.'
const CLOSE_MS = 10_000

// What `promise` gives, or undefined when it takes too long.
function within(ms, promise) {
  let timer
  return Promise.race([promise, new Promise((done) => (timer = setTimeout(done, ms)))]).finally(() => clearTimeout(timer))
}

/**
 * A fresh browser context for one play of the game. Returns:
 *   context
 *   send(request)   answers one of its requests from Node (lib/network.mjs)
 *   close()         closes it, and gives up waiting after a while
 *   blocked()       the requests a served game could not make: [{ what, why }]
 *   stopped()       'refused' when a session or a write was, 'time' when the play took
 *                   too long, or null
 *   whyNotPlayed()  why the game must not be played, or null when it may be
 *   whyNotJudged()  why what is on screen may be this check's doing, or null
 *   explain(error)  the plain reason a call on the page failed
 *
 * A play that goes on too long is closed here, which makes every call waiting on the
 * page fail, so a page that hangs cannot hold the run up.
 */
export async function openContext(browser, target, options) {
  const blocked = []
  const waiting = new Set()
  const wall = target.served ? await refuseAll(target.served, blocked) : null
  // Service workers send requests that routes never see.
  const context = await browser.newContext({ ...options, serviceWorkers: 'block', ...(wall ? { proxy: wall.proxy } : {}) })
  const send = sendFromNode(context)
  const confirmed = new Set()
  if (wall) await blockWrites(context, { served: target.served, confirmed, send, blocked, waiting })
  let sharedWorker = false
  if (!wall) await replaceSharedWorker(context, () => (sharedWorker = true))
  // Added last, so it is asked first.
  const player = await requireTestPlayer(context, { confirmed, send })
  // What has not arrived by now never will.
  const closeContext = () => {
    for (const { what } of waiting) blocked.push({ what, why: 'It had not arrived when the play ended.', needed: true })
    waiting.clear()
    return context.close().catch(() => {})
  }
  let tooLong = null
  const timer = setTimeout(() => {
    tooLong = TOO_LONG
    closeContext()
  }, PLAY_MS)
  const whyNotJudged = () => {
    if (player.refused || tooLong) return player.refused ?? tooLong
    if (sharedWorker) return 'The game uses a shared worker, which this check does not allow.'
    if (blocked.some(({ needed }) => needed)) return 'A request this screen may depend on was blocked or did not arrive.'
    return waiting.size ? 'A request this screen may depend on had not arrived yet.' : null
  }
  return {
    context,
    send,
    async close() {
      clearTimeout(timer)
      await within(CLOSE_MS, closeContext())
      wall?.stop()
    },
    blocked: () => blocked.map(({ what, why }) => ({ what, why })),
    stopped: () => (player.refused ? 'refused' : tooLong ? 'time' : null),
    explain: (error) => player.refused ?? tooLong ?? error.message.split('\n')[0],
    whyNotPlayed: () => player.refused ?? (target.served || player.seen ? null : 'Not played: the page never used the Gamestage player API, so a play could not be marked as a test.'),
    whyNotJudged,
  }
}

// Routes never see a shared worker's requests, so its plays could not be checked. The
// page gets one that starts nothing, and `used` is called.
async function replaceSharedWorker(context, used) {
  await context.exposeBinding('gameReviewSharedWorker', used)
  await context.addInitScript(() => {
    window.SharedWorker = class extends EventTarget {
      port = new MessageChannel().port1
      constructor() {
        super()
        window.gameReviewSharedWorker()
      }
    }
  })
}

/** Opens a page and fails with a plain reason when it does not answer. */
export async function openPage(page, entry, options) {
  const response = await page.goto(entry, options).catch((error) => {
    throw new Error(`${entry} did not open: ${error.message.split('\n')[0]}`)
  })
  if (response && !response.ok()) throw new Error(`${entry} did not open: it answered ${response.status()}.`)
}

/** What holds the game: its frame inside a host page, or the page itself. */
export async function gameFrame(page, hosted) {
  if (!hosted) return page
  const iframe = await page.waitForSelector('iframe', { timeout: 15000 }).catch(() => {
    throw new Error('The host page has no iframe with the game in it.')
  })
  return (await iframe.contentFrame()) ?? page
}

/**
 * Waits for the game's own page to answer, and fails when it does not or answers
 * with an error. openPage sees only the top page, and a host page may set the game's
 * address late.
 */
export async function checkLoaded(frame) {
  const answered = () => {
    if (location.protocol === 'chrome-error:') return 'nothing'
    return location.href !== 'about:blank' && performance.getEntriesByType('navigation')[0]?.responseStatus
  }
  const status = await frame.waitForFunction(answered, null, { timeout: LOAD_MS }).then((result) => result.jsonValue(), () => 'nothing')
  if (status === 'nothing') throw new Error('The game did not open: nothing answered at its address.')
  if (status >= 400) throw new Error(`The game did not open: it answered ${status}.`)
}

/** Closes the browser, and gives up waiting after a while. */
export const closeBrowser = (browser) => within(CLOSE_MS, browser.close().catch(() => {}))

/** The path of a closed game's recording, or null when there is none. */
export const recordingOf = async (page) => (await within(CLOSE_MS, page.video().path().catch(() => null))) ?? null

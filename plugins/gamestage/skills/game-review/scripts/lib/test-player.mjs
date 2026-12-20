// Makes sure every play is a test player's, so it never reaches a real leaderboard.
//
// Gamestage decides who is playing once, when the game asks for a session. That
// request is marked as a test, and the answer reaches the game only if it names a
// test player. Every other write to the player API must carry a session confirmed
// that way: the page could hold a real one. This holds on any host, not only
// Gamestage's own.
//
// A fan may be signed in as well, by a host page for example. The player API then
// counts the play as a test, because of the session beside the sign-in. It does not
// when the sign-in is another guest's, so that play is stopped. The Arcade, Draft and
// Quiz Engines see only a token, so a write to one is let through only when its token
// names a test player.
//
// This protects real results from an ordinary game. It does not hold a page that
// already has a real fan's session or token and sets out to use it: one could send a
// play as it unloads, or spell the address so that it is not recognised.

import { NOT_ALLOWED, READS, deliver, isAllowed } from './network.mjs'

const PLAYER_API = '/play/v1/games/'
const ENGINE = /\/api\/(arcade|draft|quiz)\//
const SESSION = /\/play\/v1\/games\/[^/]+\/session\/?$/
const LOOPBACK = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$/

const readJson = (body) => {
  try {
    return JSON.parse(body)
  } catch {
    return null
  }
}

/** Whether a session answer is safe to play with. */
export function isTestSession(session, url) {
  if (session?.player_id !== undefined) return String(session.player_id).startsWith('anon:test.')
  // `gamestage dev` gives an arcade game a local session that names no player.
  return LOOPBACK.test(new URL(url).hostname) && /^local-[0-9a-f-]{36}$/.test(session?.token)
}

/** The player a token names: a guest's in external_id, a signed-in fan's in sub. */
const playerIn = (token) => {
  const claims = readJson(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString())
  return String(claims?.external_id ?? claims?.sub)
}

const bearerIn = (authorization) => /^Bearer (.+)$/i.exec(authorization ?? '')?.[1] ?? ''

/** Whether the sign-in beside a test session is a real guest's, which the player API would play as. */
export const isRealGuest = (authorization) => /^anon:(?!test\.)/.test(playerIn(bearerIn(authorization)))

/** Whether an Engine will take the play behind this Authorization header as a test. */
export function isTestToken(authorization, url) {
  const token = bearerIn(authorization)
  // `gamestage dev` makes an arcade game's token from its local session.
  if (LOOPBACK.test(new URL(url).hostname) && /^local\.local-[0-9a-f-]{36}$/.test(token)) return true
  return /^(anon|id):test\./.test(playerIn(token))
}

/**
 * Guards a browser context. Returns { seen, refused }, kept up to date:
 *   seen     the page has used the Gamestage player API
 *   refused  why a session or a play was stopped, or null
 * The origin of a confirmed session is added to `confirmed`.
 */
export async function requireTestPlayer(context, { confirmed, send }) {
  const player = { seen: false, refused: null }
  const sessions = new Set()
  context.on('request', (request) => {
    if (new URL(request.url()).pathname.includes(PLAYER_API)) player.seen = true
  })
  await context.route((url) => url.pathname.includes(PLAYER_API) || ENGINE.test(url.pathname), async (route) => {
    const request = route.request()
    const { origin, pathname } = new URL(request.url())
    const stop = (why) => {
      player.refused ??= `Play stopped: ${why}.`
      return route.abort().catch(() => {})
    }
    if (READS.includes(request.method())) return route.fallback()
    if (request.method() !== 'POST' || !SESSION.test(pathname)) {
      const headers = request.headers()
      const isTest = pathname.includes(PLAYER_API) ? sessions.has(headers['x-gamestage-player']) && !isRealGuest(headers.authorization) : isTestToken(headers.authorization, request.url())
      return isTest ? route.fallback() : stop(`the page wrote to ${origin} as someone who is not a test player`)
    }
    const refuse = (reason) => stop(`${origin} was asked for a test player and ${reason}`)
    let answer
    try {
      answer = await send(request, { 'x-gamestage-test': '1' })
    } catch (error) {
      return refuse(`could not be reached (${error.message})`)
    }
    if (!answer) return deliver(route, null)
    if (!isAllowed(request, answer)) return refuse(NOT_ALLOWED)
    if (answer.status !== 200) return refuse(`answered ${answer.status}`)
    const session = readJson(answer.body)
    if (!isTestSession(session, request.url())) return refuse('did not answer with one')
    confirmed.add(origin)
    if (session.token) sessions.add(session.token)
    await deliver(route, answer)
  })
  return player
}

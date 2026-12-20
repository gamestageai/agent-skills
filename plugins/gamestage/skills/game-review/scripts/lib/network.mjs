// Sends a page's requests from Node instead of the browser, and stops a game
// served from a folder changing anything on another host.
//
// Blocking requests in the browser is not enough: a shared worker, a socket opened
// in a worker, and a beacon sent as the page closes all get past Playwright's
// routes. So the browser is given a proxy that refuses everything and writes down
// what it was asked for, and the only way out is through the routes here.
import { createServer } from 'node:http'

export const READS = ['GET', 'HEAD']
const TIMEOUT_MS = 30_000
const READ_ONLY = 'Blocked: a game served from a folder may only read from other hosts, and only from its page or the page\'s own workers.'
const NO_STREAM = 'Blocked: a live stream cannot reach a game served from a folder. Serve the game yourself and give its address as --url.'

/** What a page is told when a host will not answer it, after the host's name or "It". */
export const NOT_ALLOWED = 'does not allow this address. Serve the game at an address it allows and pass --url'

// Where Gamestage takes a play: the player API and the Engines, and the token for them.
const GAMESTAGE_WRITES = /^\/(play\/v1\/|api\/(arcade|draft|quiz)\/|api\/auth\/token$)/

// A page whose picture or beacon fails still has the layout being measured.
const NOT_NEEDED = ['ping', 'image', 'media']

/** Launch arguments for the same browser: WebRTC would go round the proxy without this. */
export const NO_DIRECT_WEBRTC = ['--force-webrtc-ip-handling-policy=disable_non_proxied_udp']

/**
 * Starts the proxy. Returns the context option that lets a browser reach `served`
 * and nothing else, and how to stop it. Each refusal is added to `blocked`.
 */
export async function refuseAll(served, blocked) {
  const refuse = (what) => blocked.push({ what, why: READ_ONLY, needed: true })
  const server = createServer((req, res) => {
    const { origin, pathname } = new URL(req.url, 'http://127.0.0.1')
    refuse(`${req.method} ${origin}${pathname}`)
    res.writeHead(403).end()
  })
  // https and WebSocket ask for a tunnel, which names the host and no more.
  server.on('connect', (req, socket) => {
    refuse(`Connection to ${req.url}`)
    socket.on('error', () => {}).end('HTTP/1.1 403 Forbidden\r\n\r\n')
  })
  await new Promise((done, failed) => server.once('error', failed).listen(0, '127.0.0.1', done))
  server.unref() // it must not keep the command running if the browser fails
  // <-loopback> cancels Chromium's habit of never using a proxy for this machine.
  const bypass = ['<-loopback>', ...served.map((origin) => new URL(origin).host)].join(',')
  return {
    proxy: { server: `http://127.0.0.1:${server.address().port}`, bypass },
    stop() {
      server.close()
      server.closeAllConnections()
    },
  }
}

/**
 * Returns send(request, extraHeaders), which answers in the form route.fulfill
 * takes, or null when the browser is offline or closed. Fails with the cause when
 * no answer came.
 */
export function sendFromNode(context) {
  // Node does not know that a step took the browser offline, so follow it here.
  let offline = false
  const setOffline = context.setOffline.bind(context)
  context.setOffline = (value) => {
    offline = value
    return setOffline(value)
  }
  const closed = new AbortController()
  context.once('close', () => closed.abort())

  return async (request, extraHeaders = {}) => {
    if (offline) return null
    const method = request.method()
    try {
      const answer = await fetch(request.url(), {
        method,
        headers: { ...request.headers(), ...extraHeaders },
        body: request.postDataBuffer() ?? undefined,
        // A redirected write could land on a host nobody checked.
        redirect: READS.includes(method) ? 'follow' : 'error',
        signal: AbortSignal.any([closed.signal, AbortSignal.timeout(TIMEOUT_MS)]),
      })
      const headers = Object.fromEntries(answer.headers)
      // fetch has already unpacked the body, so these no longer describe it.
      delete headers['content-encoding']
      delete headers['content-length']
      return { status: answer.status, headers, body: Buffer.from(await answer.arrayBuffer()) }
    } catch (error) {
      if (closed.signal.aborted) return null
      throw new Error(error.cause?.code ?? error.message)
    }
  }
}

/** Whether a browser would let the page have this answer. Playwright does not check. */
export function isAllowed(request, answer) {
  const { origin } = request.headers()
  const allowed = answer.headers['access-control-allow-origin']
  // A page's write to its own address has an origin too, and needs no permission.
  return !origin || origin === new URL(request.url()).origin || allowed === '*' || allowed === origin
}

/** Gives the page an answer from `send`, or fails the request when there is none. */
export const deliver = (route, answer) =>
  // The page may have closed while the answer was on its way.
  (answer ? route.fulfill(answer) : route.abort()).catch(() => {})

/**
 * Lets the page read from any host, and write only to Gamestage, at an origin in
 * `confirmed`. Adds what it stops, and any read that did not arrive, to `blocked` as
 * { what, why, needed }. `needed` says the screen may depend on it. A no-cors request
 * never does, but nothing Playwright gives for a blocked request tells one apart.
 * Each needed read is in `waiting`, by the same `what`, until its answer is here.
 */
export async function blockWrites(context, { served, confirmed, send, blocked, waiting }) {
  await context.route('**/*', async (route) => {
    const request = route.request()
    const { origin, protocol, pathname } = new URL(request.url())
    if (!protocol.startsWith('http') || served.includes(origin)) return route.continue()
    const what = `${request.method()} ${origin}${pathname}`
    const needed = !NOT_NEEDED.includes(request.resourceType())
    const stop = (why) => {
      blocked.push({ what, why, needed })
      return route.abort().catch(() => {})
    }
    if (!READS.includes(request.method()) && !(confirmed.has(origin) && GAMESTAGE_WRITES.test(pathname))) return stop(READ_ONLY)
    // It never ends, so waiting for all of it would give the game nothing.
    if (request.headers().accept?.includes('text/event-stream')) return stop(NO_STREAM)
    const read = { what }
    if (needed && READS.includes(request.method())) waiting.add(read)
    let answer
    try {
      answer = await send(request)
    } catch (error) {
      return stop(`It did not arrive: ${error.message}.`)
    } finally {
      waiting.delete(read)
    }
    if (answer && !isAllowed(request, answer)) return stop(`It ${NOT_ALLOWED}.`)
    await deliver(route, answer)
  })
  await context.routeWebSocket(() => true, (socket) => {
    const { origin, pathname } = new URL(socket.url())
    blocked.push({ what: `WebSocket ${origin}${pathname}`, why: READ_ONLY, needed: true })
    socket.close()
  })
}

// Serves a folder on this machine while a run lasts.
import { readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { isInside } from './paths.mjs'

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.woff2': 'font/woff2', '.otf': 'font/otf', '.webp': 'image/webp', '.wasm': 'application/wasm' }

/** The file a request path names, or null: missing, not a file, outside the folder (by a link too), or hidden like .env and .git. */
export function publicFile(dir, path) {
  try {
    const name = decodeURIComponent(path)
    if (name.split(/[\\/]/).some((part) => part.startsWith('.'))) return null
    const file = join(dir, name.endsWith('/') ? `${name}index.html` : name)
    return isInside(dir, file) && statSync(file).isFile() ? file : null
  } catch {
    return null
  }
}

/** Serves `dir` to this machine only. Returns { port, close }. */
export async function serveFolder(dir) {
  const server = createServer((req, res) => {
    const file = publicFile(dir, req.url.split('?')[0])
    let body
    try {
      body = file && readFileSync(file)
    } catch {
      // It is there but cannot be read, which is a 404 to the game.
    }
    if (!body) return res.writeHead(404).end()
    res.writeHead(200, { 'content-type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream' }).end(body)
  })
  await new Promise((done, failed) => server.once('error', failed).listen(0, '127.0.0.1', done))
  return {
    port: server.address().port,
    close() {
      server.close()
      server.closeAllConnections()
    },
  }
}

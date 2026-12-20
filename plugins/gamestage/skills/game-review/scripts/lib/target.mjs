// Works out which page to open: the game, or a host page with the game inside it.
import { existsSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { serveFolder } from './serve.mjs'

const looksLikeAddress = (text) => /^https?:/.test(text)

function checkAddress(option, text) {
  if (!looksLikeAddress(text) || !URL.canParse(text)) throw new Error(`${option} ${text} is not a web address. Give one like https://example.com/my-game/.`)
}

function checkGameFolder(folder) {
  const index = join(folder, 'index.html')
  if (existsSync(join(folder, 'gamestage.yaml'))) {
    throw new Error(`${folder} is a Gamestage game, which needs its practice server. Run \`npx gamestage dev --serve\` in that folder, then pass the address it prints as --url.`)
  }
  if (!existsSync(index)) throw new Error(`${folder} has no index.html. Pass the folder that holds the built game.`)
  const source = /<script[^>]+src=["']([^"']+\.(?:tsx?|jsx))["']/i.exec(readFileSync(index, 'utf8'))
  if (source) throw new Error(`${index} loads source code (${source[1]}), which a browser cannot run. Build the game, then pass the built folder.`)
}

/**
 * Serves what has to be served. Returns:
 *   entry   the page to open
 *   hosted  whether the game is inside a host page
 *   served  the origins served here when the game itself comes from --folder, else null
 *   close   stops the servers
 * @param {{ url?: string, folder?: string, host?: string, hostQuery?: string[] }} options
 */
export async function openTarget({ url, folder, host, hostQuery = [] }) {
  const hostFile = host && !looksLikeAddress(host) ? resolve(host) : null
  if (url) checkAddress('--url', url)
  if (host && !hostFile) checkAddress('--host', host)
  if (folder && !(existsSync(folder) && statSync(folder).isDirectory())) throw new Error(`--folder ${folder} is not a folder.`)
  if (!url) checkGameFolder(folder)
  if (hostFile && !(existsSync(hostFile) && statSync(hostFile).isFile())) throw new Error(`--host ${host} is not a file. Pass the host page's .html file or its address.`)

  const servers = []
  const origins = []
  const serve = async (dir, hostname) => {
    const server = await serveFolder(dir)
    servers.push(server)
    origins.push(`http://${hostname}:${server.port}`)
    return origins.at(-1)
  }
  const game = url ?? `${await serve(resolve(folder), '127.0.0.1')}/index.html`
  let entry = game
  if (host) {
    // "localhost", not 127.0.0.1, so the game is on another site, as it is in a real host.
    const page = new URL(hostFile ? `${await serve(dirname(hostFile), 'localhost')}/${encodeURIComponent(basename(hostFile))}` : host)
    page.searchParams.append('game', game)
    for (const pair of hostQuery) page.searchParams.append(...pair.split(/=(.*)/s).slice(0, 2))
    entry = page.href
  }
  return { entry, hosted: Boolean(host), served: url ? null : origins, close: () => servers.forEach((server) => server.close()) }
}

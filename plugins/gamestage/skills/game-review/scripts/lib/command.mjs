// Runs a command and turns anything that goes wrong into a message and exit code 2.
import { realpathSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { plainText } from './plain-text.mjs'

const complain = (error) => console.error(plainText(String(error?.message ?? error)))

/** Returns what `work` returns, which is the command's exit code. */
export async function runCommand(work) {
  // An error in a server or a browser event, which no await would catch.
  process.once('uncaughtException', (error) => {
    complain(error)
    process.exit(2)
  })
  try {
    return await work()
  } catch (error) {
    complain(error)
    return 2
  }
}

/** Whether a module is the script that was started, rather than imported. */
export const isStarted = (moduleUrl) => Boolean(process.argv[1]) && moduleUrl === pathToFileURL(realpathSync(process.argv[1])).href

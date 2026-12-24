# Finding what is wrong with a game

Part of the Gamestage skill, pack version 2026-12-24-2. Read it when a game will not load, shows nothing or shows the wrong words, before you ask the person for anything.

## When a game will not load, or shows the wrong thing

**You find the fault. The person made a game, and has no part in testing it.**
Use what you already have, in this order, and stop at the first that explains it:

| Look at | In a shell | In a chat |
| --- | --- | --- |
| Is it live, and has it a round? | `status <game>` | `get_game`: `state` and `round` |
| What failed | `logs <game>` | `get_game_logs` |
| Does the page answer? | fetch the address `status` prints | the address in `get_game` |
| What a fan sees | `look <address>` | `preview_game` with its files |

If `look` or `verify` finds no browser on this machine, carry on without it and
say which check you could not make.

| What you find | What to do |
| --- | --- |
| No round | `round push <game>`, or `push_round` in a chat |
| No round in a Predict game | `round matchweek <game>`. Not in chat yet |
| No questions in a quiz | Write the day's questions in a file, then `round season <game> --file <file>`. Not in chat yet: say so, and offer to write the file for them to run |
| No round in a Mystery game | No command writes one. Send an `issue` asking Monterosa to add it |
| Suspended | Ask if they want it back on, then `wake <game>` |
| Archived | Tell them. Somebody took it off the air on purpose |
| Words or colours missing | Read the log: it names each value that was not written. Correct `gamestage.settings.json` and deploy again |
| The page asks for a file that is not there | A build deployed from the wrong folder: `npm run build`, then `deploy <game> --dir dist` |
| Nothing explains it | `issue "<what is wrong>" --game <game>` shows the report. Add `--send` once they agree |

**Never ask them to:**

- install a browser, the desktop app, an extension or Playwright, or finish a
  browser setup card. If your host offers one, decline it and carry on.
- open the browser's developer tools, or read an error out to you.
- go to Studio to mend their own game.

**One more thing still needs Studio**: a word or colour somebody has typed there. A
deploy keeps their value, and the log names the field. Say which field it is and
ask who runs the game in Studio. If nobody does, send an `issue` asking Monterosa
to change it, so the person has nothing to do.

This is for a creator mending a game. A producer who runs one in Studio, or
somebody who asks for Studio, still gets its link from `open <game> studio`.

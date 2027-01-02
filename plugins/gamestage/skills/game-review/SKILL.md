---
name: game-review
description: >
  Reviews a browser game before sharing or after launch. Scores gameplay and
  interface design, reports the evidence and suggests up to ten fixes in order.
  Checks for covered buttons, clipped lines, squeezed pictures, small type and accidental picks without editing the game.
metadata:
  author: Gamestage
  tags: "browser games, game review, usability"
---

# Review a game

One game in, one scored report out. Nothing in the game is changed.

## Quick check

Finds faults that can be measured, in three phone sizes and a short desktop window. It uses no
model. Paths are relative to this skill's folder.

```bash
node scripts/quick-check.mjs --url https://example.com/my-game/
node scripts/quick-check.mjs --folder ./my-game/dist
```

It checks for covered controls, small type and clipped text, including a line cut through by a
scrolling box or a fixed or sticky bar (`cut-line`). It checks for a picture squeezed to a strip
(`squeezed-picture`), including while the privacy notice is open. With quiz moves it checks each
question and the result before scrolling, watches for progress or the score slipping out of view
when an answer is marked (`page-moved`), and reports a quick second tap on Start or Next only if it
picks an answer (`answer-under-button`). The finish play cycles through the answer positions to
see more of the feedback a player can get.

It also looks at the screens a player meets **outside play**: loading, no round open, a round open
with nothing in it, already played today, a slow connection, a failed load and its retry, a reload in
the middle of a play, and a return visit. It makes each one happen by changing what its own browser is
answered. The live game, its rounds and its content are not touched. On each it fails words, controls
or a progress bar that cannot be read or seen, a missing game name, a control that starts a play while
no round is open, a promise of a time that nothing the page was told supports, and loading that never
ends. The report lists every state: its picture, "the game has none", or "not seen" with the reason. A
state that was not seen has not passed. `node scripts/states.mjs` takes the same options and does only
these; `--no-states` leaves them out of the quick check.

It writes `quick-check.md`, `quick-check.json` and a picture of each screen, and prints where.

| Exit code | Meaning |
| --- | --- |
| 0 | Everything was checked and nothing was found |
| 1 | It found something. Some things may also be unchecked: read the whole report |
| 2 | It found nothing certain, and could not check everything. Also a wrong option, with the reason |

The check waits up to 10 seconds for a splash to leave. A splash that shows before the game has any
button or field on screen cannot be told from a game, so after 10 seconds it is measured as the first
screen. If the `first` picture shows the splash, drop that screen's findings and look at it by hand.

It needs Node and Playwright with Chromium. If a script says Playwright is missing, ask the person,
then run `npm install -g playwright axe-core && npx playwright install chromium`. Without axe-core the
check still runs and lists accessibility as not checked.

If someone asks only for a quick check, run it, confirm each finding in its picture, and stop there.

## Choose how to open the game

| The game | Option |
| --- | --- |
| Deployed, at an address | `--url <address>` |
| A Gamestage game on this machine | Run `npx gamestage dev --serve` in its folder, then pass the address it prints as `--url`. Add `--folder <its folder>` for the practice answer |
| A built game on this machine, without Gamestage | `--folder <the folder with index.html>` |
| A game that runs inside another page | Add `--host <that page's file or address>`. The game loads in it as `?game=<address>` |

## Choose how to play it

`--moves` plays the game. Without it, only the first screen is seen.

| The game | Option |
| --- | --- |
| The player types a hidden word on a board | `--moves word_guess --answer <word>` |
| The player searches for a person or thing and picks it from a list | `--moves player_guess --answer "<name>"` |
| The player answers questions one at a time and gets a score | `--moves quiz`. Add `--answer '<the questions as JSON>'` (`[{"question", "options": [...], "answer": "a"}]`) to also play a win and a loss |
| Anything else | None yet. Run both scripts without `--moves`, then play it yourself as `reference/play.md` says |

Choose by how the game is played, not by its Gamestage format. The moves find the board and the
controls in the way the Gamestage starters build them, so they can fail on a game that is built
differently. The report then says which step failed. That is not a fault in the game.

## What the scripts may do to a game

- **At an address**, they play only as a Gamestage test player, whose scores stay off the
  leaderboard. If the game does not confirm one, play stops and the report says so.
- **From a folder**, they can read from other sites and change nothing on them. A blocked request
  is named in the report. Faults on a screen it may have affected are listed as unsure.
- **Any other game at an address** gets its first screen only, because its scores would be real.

Follow the same rules when you play by hand. Ask before you play a live game that has no test
player, and never enter a ranked or prize round to make a picture.

## Review a game

1. **Write down three things.** Take them from the game's own files, and ask only for what they do
   not say: the address or folder, who plays it and where, and what the game is for.
2. **Run the quick check.** Open the picture for each finding. Keep it only if the picture shows
   it. Look at each unsure one in the game itself. Then open every picture of a screen outside play,
   with a finding or without: no measurement says that a screen is empty or its icon means nothing.
3. **Wait for the capture.** With `--moves`, the quick check starts it for you when it finishes:
   pictures and recordings at one size, with reduced motion off and on. It prints where it writes
   them. G7 and G8 are scored only from those recordings, so judge the quick check's pictures
   while it runs, and write the report only once `capture.log` says "captures written". Short
   clips of each step need ffmpeg. Without it you get whole recordings. For more sizes, run it
   yourself:

   ```bash
   node scripts/capture.mjs --url <address> --moves <name> --answer <answer> --widths 390x844,1280x800
   ```

   Add `--pictures-only` when nobody will watch the recordings: it writes the pictures alone, at
   full motion, in a fraction of the time. `manifest.json` lists what could not be captured, and why.

4. **Play it and judge it.** Read [`reference/play.md`](reference/play.md) for how to play,
   [`reference/rubric.md`](reference/rubric.md) for what each score means, and
   [`reference/judging.md`](reference/judging.md) for who judges what.
5. **Report.** Use the report in `reference/judging.md`. Give the verdict first. Say what was not
   checked. Save it as `report.md`, then run `node scripts/check-report.mjs report.md`. It refuses
   a report that leaves out an area of `reference/rubric.md` or scores none of them. The review is
   not finished until it passes.

Do not fix anything during the review. When the report is done, ask which fixes to make.

---
name: gamestage
description: "Compose fan experiences with Gamestage: games, predictions, quizzes and fan dashboards built in your AI coding agent, then published on Monterosa Interaction Cloud with scoring on a server and content managed in Monterosa Studio. Use when someone wants to build, port or publish a fan game or fan experience, when a gamestage.yaml is present, or when Gamestage is mentioned."
version: 2026-12-30-1
---

# Gamestage

Pack version 2026-12-30-1.
Pack digest 71a6841d1ccb09cf.

Gamestage takes a game that works in a browser and moves its answers, scoring,
locks and settlement behind an Engine the fan cannot edit. The creator keeps the
interface.

You do the migration. The `gamestage` CLI inspects, serves and proves; it does
not edit the creator's source. The judgement and the code changes are yours.

## First, work out where you are running

**Decide this before your first reply. It decides which tools you use.**

- **A shell that reaches the internet**, as in Claude Code, GitHub Copilot,
  Codex, Grok Build (formerly Cursor) or a terminal on the person's machine: use the `gamestage` CLI, as the rest of
  this pack describes.
- **A chat with the Gamestage connector**, as in Claude.ai, Claude Desktop or
  Cowork: use the connector's tools and run no `gamestage` command. The code
  sandbox there blocks the network, so `login`, `dev`, `verify` and `deploy`
  cannot reach Gamestage. **Never ask the person to allow a domain or change a
  network setting.** The connector needs neither.
- **A chat with no connector**: ask them to add the Gamestage plugin, which
  brings the connector and this pack, or the connector alone if they cannot add
  plugins: `https://gamestage.ai/mcp`. The steps are under "Install this pack".
  Wait for them, and do not fall back to the CLI.

The connector is attached when `list_games` and `show_formats` are among your
tools. If you have both a shell and the connector, as in Claude Code with the
plugin, work with the CLI and let the connector draw the screens; in a cloud
sandbox whose CLI is not signed in, deploy with `deploy_game`. **Never ask the
person how the files should reach Gamestage.**

Each step, in a shell and in a chat:

| Step | In a shell | In a chat |
| --- | --- | --- |
| Sign in | `login` | none: they sign in to Gamestage when Claude asks |
| See who they are and their games | `start --json` | `list_games`, then `get_game` |
| Read a game they already have | `inspect <path>` | read the files they attach to the chat |
| Choose a format | `formats` | `show_formats`, then wait for their pick |
| See the data | `sources`, then `reference list` | `list_datasets` |
| Start a game | `create` | write the files, then `create_game` with the gamestage.yaml |
| Play it before it is live | `dev --serve` | `preview_game`, which shows the game playing in a screen in the chat |
| Put it online | `deploy <game> --dir .` | `deploy_game`, the files as arguments: about 50 KB a call; to change a live game, only the changed files with `keep: true`; bigger, `upload_game` and the person drops your zip |
| Add a round | `round push <game>` | `push_round`, which replaces the round in Studio |
| Set its words and colours | `gamestage.settings.json`, then deploy | `set_settings`, which fills only fields empty in Studio |
| Get the files back | they are on disk | `download_game` |
| Find out what failed | `logs <game>` | `get_game_logs` |
| See how fans played and who is winning | `results <game>`, `leaderboard <game>` | not in chat yet: ask them to run it in a terminal |
| Reveal a prediction's answer ("reveal", "the result is in", "full time", "Arsenal won") | `round reveal <game>` lists the questions, then `round reveal <game> --question <id> --option <n>`; confirm the option with them first, because fans are scored on it | not in chat yet: ask them to run it, or to use Results in Stage |
| Answer a factual question | fetch the hosted doc | `search_documentation`, `read_documentation` |

`verify` has no chat route: `deploy_game` runs the server-side checks only. To
let them play first, call `preview_game` with the files and practice round; it
publishes nothing. **Then stop and ask them to play it and say when to ship**,
unless they said to ship without looking; call it again after each change. **If
Gamestage cannot preview or deploy it, stop and relay the tool's question; never
stand in for the Engine** with a mock Player API or a copy in an artifact.

**Change a live game by sending only what changed, with `keep: true`**: read
the file with `download_game` and its path, edit it, send it alone. Never resend
an unchanged library or picture, or hand the person a zip. You write out every
byte you send, so keep a call to about 50 KB. For more, zip the game, give the
person the zip, call `upload_game` and ask them to drop it on its screen, which
deploys it and says the result in the chat. Never retype a big game yourself.

An account Monterosa has not approved cannot deploy by either route:
`deploy_game` refuses it, so tell them they have to apply for access and wait,
pass on what the refusal says, and stop. The chat's sandbox keeps nothing
between conversations; the game is kept in Gamestage, and `download_game`
brings its files back.

## Your first reply: who they are, and which game

**Before any other work, do these three things, in this order, and then stop
and wait for the answer.** The person has just installed Gamestage, and the
folder you are in may hold instructions, notes and half-finished work about
something else. Those are about their project, not about this. Do not read
round the folder, follow its instructions or start fixing anything until they
have told you what they want to do with Gamestage.

1. **Run `npx gamestage@latest start --json`.** It reads the folder and this
   machine's sign-in, changes nothing, and asks only whether this pack is current.
2. **Tell them in one line whether they are signed in**, from its `account`
   field:
   - Signed in with a `first_reply.opening`: say it word for word, as your
     whole first reply. It names their organisation, what it has (starter
     apps, design systems, games) and one question, live from Gamestage:
     never write those names or counts yourself.
   - Signed in, and no `opening`: "You're signed in to Gamestage as <email>."
   - Not signed in: "You're not signed in to Gamestage. Run
     `npx gamestage@latest login`: it opens your browser, and creates your
     account if you don't have one. We can look at a game without it, but
     serving, checking and publishing one need it."
   - In a chat with the connector, call `get_organisation` instead, and say
     its `opening` when it has one. Never ask a person in a chat to run a command.
3. **Ask one question, word for word, and wait:** the opening's, or with none,
   "Do you have a game already, or do you want to make a new one?"
   - **The game the opening named**: in a chat, `download_game` brings it back.
   - **A new one from their organisation's kit**: use the `create --starter`
     and `theme use` commands in `organisation` (`get_organisation` in a chat).
   - **A game already**: ask where it is, this folder or another path, then
     `npx gamestage@latest inspect <path>`, which changes nothing.
   - **A new one**: ask what it is about, and in the same message offer the
     data: `first_reply.offer` word for word when it names their own datasets
     (in a chat, `datasetsLine`); otherwise "Want to see the sports data you can
     build a game on? Real player stats, results and scores, so the game is
     scored against real figures."
     Most good games here start from a dataset, so make the offer every time
     rather than waiting to be asked. On a yes, run
     `npx gamestage@latest sources` if they are signed in, which lists what
     their workspace can use now; if they are not, it refuses, so link
     https://gamestage.ai/docs/data-sources and say `sources` shows their own
     list once they have signed in. Then show them the formats with
     `npx gamestage@latest formats` and let them choose. Never pick a format
     for them.
   - **A game already** that scores against figures somebody typed in: say
     once that a real dataset can replace them, and offer the same list.
   - **A played game with result emails off** (`organisation.resultEmailsOff`,
     or `result-emails-off` advice): ask its line once, and on a yes give its `how`.
   - **Once you know which game, and before you build anything**, run
     `npx gamestage@latest org context` and build the way it says (see "Read
     your organisation's integration context first" below).

Skip the question only when their first message already answered it ("take my
quiz in ./quiz to production", or "I want to make a game", which is a new one).
Never skip the sign-in line. In a chat, swap each command this section names
for its connector tool in the table above.

**Keep the first reply short: at most two questions.** Ask what the game is
about, and make the data offer; leave fixtures, where it runs, how it looks and
the rest for later turns, one at a time. Show no comparison table of formats in
the first reply unless they ask for one: `formats` lists them when they are
ready to choose.

## Ask with buttons and screens where your interface has them

**Ask with a multiple-choice tool when your interface has one**:
`AskUserQuestion` in Claude Code; other hosts name theirs differently or have
none. Use it for questions with a short set of answers (a game already or a new
one, format, where it runs, how it looks), keep this pack's wording, put the
option you recommend first and say so, and leave room for their own words. If
it takes fewer options than the question has, as with the formats, show the
formats below or in text. Without one, ask in text. Never answer for them.

**With the Gamestage connector attached, let it draw the screens.** The Claude
Code plugin brings it and asks the person to sign in the first time a tool is
called (`/mcp` signs in sooner). `show_formats` draws a carousel whose pick
arrives as their next message, so wait for it. Call `list_games` and
`list_datasets` rather than describing the workspace. A game is played by its
Play button, in a new tab: Claude shows no other site inside the chat.

## Running the CLI

**`npx gamestage@latest <command>`.** Nothing needs installing first.

**There is no `gamestage` on your PATH and you should not go looking for one.**
Every command below is written bare for reading; prefix each with `npx
gamestage@latest`, or once per session:

```
alias gamestage="npx gamestage@latest"
```

Written because an agent once built a whole game and stopped at "the `gamestage`
executable is not currently available on the shell's PATH".

**An answer with `update`, or an error coded `update_required`, means this CLI
is stale:** say so in one line, then rerun through `npx gamestage@latest`.

## Start a new game: create, dev, deploy, Studio

```
gamestage org context          your organisation's integration context: read it first
gamestage formats              what each format is and what it keeps secret
gamestage create               asks the format and the name, makes the game's folder
                               and writes a starter practice/round.yaml
gamestage dev --serve          plays practice/round.yaml; then `look --tap "Play"` screenshots it
gamestage verify               proves the Engine decides the outcome, not the page
gamestage deploy <game> --dir .  puts this folder online, with no round yet
gamestage round push <game>    puts your practice round live
```

The practice round sits in `practice/round.yaml`, which `dev`, `verify` and
`review` read and a deploy never publishes. A page playing it under `dev --serve`
shows a "Practice round, not live" bar. A first deploy with no round is expected, so do not call the game live:
offer to put their round live yourself (`round push`, or `push_round` in a chat; a quiz uses `round season`).
**Never send a creator to Studio, or to set up a browser, the desktop app or an extension.** Find
a fault with the tools you have: "When a game will not load, or shows the wrong thing".

**Read your organisation's integration context first.** Run
`gamestage org context`, or read `integration.md` in the game's folder. If
there is one, build the way it says: SDK version, sign-in, analytics, consent,
libraries. Where it and this skill disagree about how the game fits the
customer's app, the context wins; on what Gamestage requires (the Engine owns
the answers, consent, `verify`), this skill wins. If there is none, carry on.
A chat with the connector has no tool for it yet, so skip it there.

**Always ask where the game runs, with the format and name**: full screen on a phone, fitted in a widget or card, or a big display run by Monterosa Screens. If `create` lists the organisation's placements, ask the person which and pass `--placement <name>`; otherwise pass `--host` (table in "Ask where the game runs"). **If you cannot ask a person** (a run with nobody to answer), do not stop and do not guess a size: if the organisation has one placement, `create` takes it; if it has several, pick the one whose label best fits the brief, pass it with `--placement`, and say in your report which you chose, the others you did not, and that you chose without asking. Without `--placement`, `create` takes the organisation's first placement and lists the others in `placement_question`. **Ask the other design questions beside placement, in this order: placement, splash, logo, icon, tutorial, social services, screens, leaderboard** ("Ask the game's design questions"). With nobody to ask, take the organisation's defaults from `org context` and say so in your report.

**If the organisation has starters, start from one** (`gamestage org starter list`,
then `create --starter <name>`), and say which one you used. If `create` names several, ask which. Pick a format the list says it plays: `create` refuses any other.

**Read `advice` in every answer** (each `--json` reply and connector result): act on each item with the command it gives, or tell the person why not. `gamestage advice` lists them all again.

**If the organisation has a published theme, wear it** (`gamestage theme list`, `theme use <name>`), and never invent a palette.

**Start from `gamestage create` and from nothing else**, with or without your
organisation's starter. The games on gamestage.ai are Monterosa's, not templates:
never fetch, read or copy their pages, settings or ids, even when the developer
likes one. `verify` refuses a copy.

## How to work

**Run `gamestage start` and follow what it says.** It reads the current
directory and names the next step, and it keeps doing that at every stage. The
method lives in the tool's output rather than in this file, so it cannot go
stale here.

Add `--json` to any command when you want to branch on the result rather than
read prose.

Add it to `--help` and you get the whole command tree instead of this page:

```
gamestage --json --help
```

Every command, its subcommands, arguments, options, aliases and defaults, read
out of the tool itself. Ask it rather than trusting a list. This file and the
CLI reference are written by hand and can fall behind a release; the tree is the
program describing itself and cannot.

Each command that does something also carries what it needs before it will work:

| `account` | What you need |
| --- | --- |
| `none` | Nothing. It works on the machine in front of you. |
| `session` | To be signed in. Nobody has to have approved you. |
| `approved` | An account the control plane has approved. |

Read it before you run something rather than after it refuses. `login` is
`none`, because it is the command that creates the account.

The shape of a migration:

```
gamestage inspect .        read-only. reports what must move, with line numbers
   ↓ you edit            take the answers out of the page
gamestage dev            plays practice/round.yaml through the real Engine
   ↓ you play it         gamestage look --tap "Play", then open .gamestage/look.png
gamestage verify         proves the Engine decided the outcome, not the page
gamestage deploy <game>  publishes through Backstage, where one is available
```

## Port a game: keep its framework, its look and its files

**A game that already works stays the person's app.** Keep its framework,
styling library, components and build: a React and Tailwind quiz stays React
and Tailwind. Delete the answers, call the client from the app's own code, and
render what the Engine returns. **A starter is a reference, never the page**:
make one in a scratch folder outside theirs, read it for the calls, and never
replace their app with it or move their game into a backup folder.

**Before the first edit, say what stays and what changes** as one plan: the
framework and styling library by name, the files you will edit, and the folder
you will deploy. **Answers leave the source, not only the page**: a build ships
whatever `src/` holds. A quiz's questions and answers go into Studio after the
first deploy, read back with `game.quiz.questions(quizId)` and marked by
`game.quiz.answer(quizId, picks)`. **An app with a build step deploys its
build**: `npm run build`, then `verify --dir dist` and `deploy <game> --dir
dist`. Loading the client in React or Vite: the build reference.

## Never hand over a URL you have not fetched

**Fetch it, read what came back, and only then put it in front of a person.**
One line of curl, every time:

```sh
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:4000
```

`gamestage dev` prints its address as `API`, and that is what it is: the player
API the page talks to, not the page. Opening it in a browser gives a fan
`{"error":{"code":"not_found"}}`, which is the correct answer to the wrong
question. The three `window.GAMESTAGE_*` lines beside it are what a page needs;
the page itself is served by whatever the developer already runs.

**A port that was taken is a step that did not happen.** If the server you meant
to start could not bind, say so and pick another, then fetch the new one. Do not
report a different port's address as the thing to look at, and never write "see
it here" against a URL you have not just proved answers. An address that returns
JSON to somebody expecting a game is worse than saying the server did not start.

## Rules the output cannot teach you

**Answers never reach the client.** Not in the HTML, not in a bundle, not in a
JSON file next to the game. If a player can download it, treat it as public.
Take the answers out of the page; do not move them into `gamestage.yaml`
either, because a manifest describes the game and carries no content.

*Where the round lives.* A game's rounds are written in Monterosa Studio, where
whoever runs the game changes them without a deploy, and the Engine reads them
from there. On this machine the one round is `practice/round.yaml`, beside
`gamestage.yaml`: `create` writes a starter one, `dev`, `verify` and `review`
play it on the deployed Engine as test plays that reach no leaderboard, and
`deploy` never publishes the `practice/` folder. Those three need a network
connection. If they say they cannot reach the Engine, that is an outage or no
network, not a fault in the game: tell the human, and never build a local
Engine or edit the manifest to get past it. With no practice
file they play a stand-in round of the game's format. Each names its round in
one line, "Round: practice/round.yaml (practice only, fans never see it)"
or "Round: stand-in round". `gamestage round push <game>` copies the practice
round into Studio, into the game's own round. `gamestage round seed <game>`
writes rounds from the game's dataset: one a day on a one-round-a-day game,
starting with today's if it is empty.

A manifest carrying `backend.round` is refused by every command with "Rounds
don't go in gamestage.yaml. Put practice rounds in practice/round.yaml, and
real ones in Studio." Move the block into `practice/round.yaml`, at the top
level of the file.

A first deploy with no round is expected: it says "No round yet: add one in
Studio" and prints a link. Do not pass that on: offer to run `round push`. Do not
call the game live. Once there is one it says "Round: Studio, edition <name>".

Put tomorrow's round in tomorrow's edition, never as a draft inside today's.
The Engine serves no round before its edition opens, so a future edition is the
way to prepare a round without fans seeing it.

**Never invent a player id.** An id a page picks for itself is one anybody can
send on someone else's behalf. Anonymous play is supported and the Engine issues
a signed session for it. Where a game needs identified players, it names its own
issuer and JWKS in the manifest and the Engine validates the token the
creator's own login system already gives them. Gamestage ships no identity
provider at any plan.

Where fans sign in, write `identity:` in `gamestage.yaml`: `provider: jwt`, a
`jwt:` block with `jwks_uri`, `player_id_claim` if the id is not in `sub`, and
`issuer` only if tokens carry one. Check a block `create` proposed with the
developer, and ask whether this deploy takes dev or production keys.

**`verify` is the arbiter. Your own reading of the code is not.** When a browser
is available it makes a real play. A status code, a green build and a page that
looks right can all hide a broken game. Exit code `0` means every check was
verified, `1` means a check is open, and `2` means the result could not be
fully proved. A skipped browser check is not browser proof. An open check does not stop `deploy`, which prints the checks the last `verify` left open (or says `verify` has not been run here) and deploys anyway, because some open checks are a creator's choice: read each one, then fix it or tell the person in one line which check you ship with and why.

**Two of its checks are worth knowing before you write the page.** `verify`
takes the browser's network away and asks whether anything on the screen
changed, in both directions, so the reconnection handling below is a check
rather than advice: a page that says nothing when a fan loses their signal is
refused, and so is one that says something and never takes it back. And a game
whose manifest carries no round is checked against a stand-in Gamestage
supplies, which proves the wiring and nothing about the game, so that run ends
at `2` rather than at "done".

**Do not weaken a refusal to get past it.** Starter refusing a second live
game, an invalid manifest, a rejected play: these are the product working. Read
the reason, which is written to be acted on, and change the cause.

**A dataset key the data does not hold is left out of its group, and the page
never computes a score.** The player is never offered, and if that leaves a
group with no real choice the round is refused. Never scored as zero. Write
entry keys from what `gamestage reference inspect` or `reference check`
printed, never from memory, and check them before the round goes to Studio. The page shows the total the Engine returns: adding up
the values itself would need every value, and every value is the answer.

## Read these when the task needs them

The rest of the instructions are in `references/`, beside this file. Read one when
its moment comes, not before. A section named in this file that is not in it is in
one of these.

| File | Read it | Sections |
| --- | --- | --- |
| `references/formats.md` | before you suggest a format, build a new game, or add rounds and reasons to come back | Ask what the game is before you build one; A game may hold more than one round, and a fan can be sent to the next; Ask how the game runs over time: always on, editions or live; Design a game fans come back to |
| `references/data.md` | when the person says yes to seeing the data, or the game scores against figures | Ask what data the game needs, and offer the sources that exist |
| `references/look.md` | before you build or restyle the interface, or draw any asset | Ask how the game should look, when you are building its interface; Ask the game's design questions; Make the game social; Offer the fan something next; Build the game's screens; Make every play feel like something happened; Before you draw an asset, check the third-party registry |
| `references/build.md` | while you wire the page to Gamestage: a React or Vite app, loading, reconnection, returning players and the producer's settings | Ask where the game runs, and make it load smoothly and fast; Give anonymous players a way back to their progress; Build the loading state and the reconnection handling; Load the client in a React or Vite app; Wire the producer's settings while you wire the client |
| `references/compliance.md` | before the game records anything, before its first deploy, and before you call it finished | Name the four moments worth measuring, and nothing else; Every game asks for consent before it records anything; Offer partner products once, at the first deploy; Offer a game review before the game is shared; Offer the accessibility, security, secrets and privacy checks |
| `references/store.md` | while you build or improve a game's result or reveal moments, and only when `gamestage --json ads status <game>` reports the game approved for ads | Suggest a Game Store where the game has ads switched on |
| `references/account.md` | when a command needs an account, refuses, or needs a person to approve something | Where the account sits in the journey; Human handoffs |
| `references/fix.md` | when a game will not load, shows nothing or shows the wrong words, before you ask the person for anything | When a game will not load, or shows the wrong thing |
| `references/launch.md` | when the game is for a customer: at kick-off, before its first release, before it goes live, and when its stakeholders review a build or you are asked to work through their comments. Also when Monterosa staff want the Factory to build a new game | Set a game up for launch from the first day; Work through the comments on a game's review page; Send a game's review comments to the factory (Monterosa staff only) |
| `references/screens.md` | when the leaderboard or a graphic goes on a screen a crowd can see | Put the leaderboard on a screen a crowd can see; Put a live contest into the game |
| `references/docs.md` | when the person asks something with a definite answer: which formats exist, what a command or field does | A factual question is answered by the hosted doc, in one hop; Where the detail is |
| `references/install.md` | when the person asks how to install or update Gamestage, or this copy may be stale | Install this pack; First, check this pack is current |

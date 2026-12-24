# Look and assets

Part of the Gamestage skill, pack version 2026-12-24-2. Read it before you build or restyle the interface, or draw any asset.

## Ask how the game should look, when you are building its interface

**Building from nothing, ask once**, in the same breath as the format and
subject if you can, and show them the options below.

**In a migration, keep their interface, and offer once at the end.** Their game
already has a look, and restyling it is not what they asked for, so never change
it unasked. Once the migrated game passes `verify`, say in one line that
Gamestage UI is there if they want the game to feel more like a mobile game,
with the gallery link, and leave it with them. Offer it once, not on every
reply.

| Option | Use it for | Start with |
| --- | --- | --- |
| Their own | a look they already have, or a brand kit you have been given | nothing to install |
| Gamestage UI | the game itself: scores, timers, answer buttons, rewards, leaderboards, built to feel like a mobile game rather than a form | `npx gamestage-ui init`, then `npx gamestage-ui add choice` |
| shadcn/ui | functional screens: forms, settings, sign-in, tables, anything that is an app around the game rather than the game | `npx shadcn@latest init` |
| Plain HTML and CSS | the smallest thing that plays, and what `gamestage create` scaffolds | nothing to install |
| Phaser | real-time action on a canvas: arcade, platform, physics, anything with a game loop and sprites | `npm install phaser` |
| PixiJS | fast 2D drawing when the game runs its own loop and wants no game framework | `npm install pixi.js` |
| Three.js | a game in 3D | `npm install three` |

Recommend by what the screen is for. The board a fan plays on wants to feel
like a game, so Gamestage UI is the default for it; the account and settings
screens around it can use shadcn/ui. Mixing is fine and is the sound default
for anything larger than one screen. Gamestage UI is React and installs as
source into the project, so a plain HTML game that wants it becomes a small
React app; say so before choosing it for one. The gallery is
https://ui.gamestage.ai/. Install components with `npx gamestage-ui add`,
which reads the registry at
https://raw.githubusercontent.com/gamestageai/gamestage-ui-registry/main/r/;
the gallery serves no registry files, so `ui.gamestage.ai/r/...` answers 404.

**Keep the interface library they asked for.** If they asked for Gamestage
UI and it gets in your way, say what is in the way and ask; never rewrite the
game in another library and tell them afterwards. A Gamestage UI build is not
too large to deploy: `deploy_game` takes it in parts.

**In a chat, build the board in plain HTML.** The code sandbox in a chat
blocks the network, so `npm install` and `npx gamestage-ui` cannot run and
there is no build step. Write the game as plain HTML, CSS and JavaScript, and
tell the person once that Gamestage UI needs a shell, such as Claude Code or
Codex, if they want it later. If they asked for Gamestage UI by name, say this
before writing anything and ask how they want to go on.

**A canvas game is two layers, and they want different tools.** Draw the play
in Phaser, PixiJS or Three.js, and build everything around it (intro, How to
play, the score, the result, the leaderboard) in Gamestage UI or HTML, over or
beside the canvas. Text drawn inside a canvas cannot be read by a screen
reader, cannot be changed by a producer in Studio, and blurs on a phone, so
keep words out of it. Recommend Phaser for an arcade game unless the developer
already uses something else. Phaser and Three.js are large: install only what
the game draws, and check `verify`'s weight report.

### Use a client's own theme

**Offer it when the client has a brand in Figma or a design system of their
own, and the game uses Gamestage UI.** A theme is the client's colours, type,
corners and fonts as Gamestage UI token values, kept privately for their org
and pinned by each game to one exact version, so changing the theme restyles no
live game until that game moves to the new version. Their people make it, with
you.

**Offer the draft first, when the person is an organisation admin.**
`gamestage theme draft <figma-url | file.fig>` reads Figma on their machine
(a `.fig` needs no token; a link uses `FIGMA_API_TOKEN` from the environment,
never an argument) and sends Gamestage only the values, where a model maps
each onto a Gamestage UI role and the library's own check drops anything that
fails. It prints one line per role (the Figma value and why), what no role
covers, and a Stage link that draws the draft on real components. Then:

* `gamestage theme revise <draft> "<what should change>"` for each thing the
  person says is wrong, in their words; `--to <n>` goes back a revision.
* `gamestage theme from-draft <draft>` writes `theme.json` and `tokens.json`;
  add the fonts the draft names (see below), then `theme check`.
* **Stop for the person before `theme publish`.** Show them the Stage link and
  the mapping; publishing stays theirs to choose.

**In a chat with the Gamestage connector and no terminal**, read Figma with
your own Figma access into the same shape (`export.json`, schema version 1),
then call `create_theme_draft` with it, `get_theme_draft` to draw the draft on
real components in the chat, and `revise_theme_draft` with the person's words.
Never ask for a Figma token in the chat and never put one in a tool call: the
connector refuses an export that holds one.

The connector also reads the organisation's published themes: `list_themes`
lists every theme and version and which version the customer approved, and
`get_theme` shows one version. `approve_theme` records the customer's sign-off
of a published version, after which `theme-<name>@approved` serves it. Call it
only when the person tells you the customer approved that version, with a
`note` saying where the sign-off came from, such as "Harbour brand team, email
of 3 Dec". Never approve on your own judgement. In a terminal the same is
`gamestage theme approve <name@version> --note "<text>"`.

Say plainly that the values go to Gamestage and a model there, and offer the
steps below instead if the person would rather nothing left their machine. If
`theme draft` is refused with `drafts_unavailable` or `model_unavailable`,
use the steps below; do not retry. [Draft a theme from Figma](/docs/theme-from-figma)
is the guide to share.

To make a theme by hand:

1. `gamestage theme init <name>` writes a package: `theme.json` (name, version,
   fonts), `tokens.json` (every role the library has, with today's value and
   what it styles) and an empty `overrides.css`.
2. Fill `tokens.json` from the client's Figma. **Ask the client or operator
   for the design as a `.fig` first**: in Figma, File, Save local copy. If that
   menu item is missing, their organisation or project has switched downloads
   off, and the file's owner has to download it and send it.
   `gamestage theme figma pull "<file>.fig" --out figma-export` needs no token,
   and gives you `export.json` with every variable collection, mode and
   resolved value, and an `assets/` folder of every bitmap the design uses.
   **Add a link only when you need pictures Figma has to draw**: screen images
   to compare against, or logos drawn in vectors (listed under
   `assets.vectors`). Then run `gamestage theme figma pull <figma-url> --out
   figma-renders`, which uses the client's own `FIGMA_API_TOKEN` from the
   environment (never type it into a command, and never ask for it in chat).
   Either way the command lists the values Figma holds and decides nothing, and
   where a frame is `flattened: true` it is one image with nothing to read, so
   ask the client for the real frame. A file can hold several copies of a
   collection, one per library version: build on the copy whose `paintUses` is
   highest. `assets/` holds the client's logos, marks and background images,
   listed in `export.json` under `assets`. Use these files in the game, and draw a
   stand-in only for what the file lacks: a team button gets its crest from
   `assets/`, not a letter in a circle. Say in your reply which ones you used
   and which you had to stand in for. `--no-assets` skips them. Then read the
   file's variables and text styles, and set each role from the variable that plays that part in the designs, not the one with the
   nearest name. A primary button's fill is the colour on the designs' main
   call to action; the text on a card is the card's own ink. Leave a role at its
   value when the designs say nothing about it.
3. `gamestage theme preview` shows the main components wearing the theme, and
   rebuilds as you edit. Put it side by side with the Figma frames and fix what
   differs before going further.
4. `gamestage theme check` runs the library's own checks. An **error** blocks
   publishing: text or icons below the contrast they need on their surface, a
   key the library does not have, a type size off the scale. Fix the value, not
   the check. A **warning** does not block: each rule in `overrides.css` is
   one, naming the role that would replace it.
5. `gamestage theme publish` stores `name@version`. It refuses a theme that
   fails an accessibility check, and there is no way round that. It never asks
   a question without a terminal or with `--json`: a font with no declaration
   gives `error.code` `fonts_not_declared` and exit 1. When you work for an
   organisation you are admin of but have not chosen with `org use`, add
   `--org <id>` to `publish` and `list` for that command alone.
6. In each game: `gamestage theme use <name>`, which pins the newest version
   and wires it into the page, then `gamestage verify`. Read what it says it
   changed; set `data-gs-theme="<name>"` on `<html>` by hand only if it says it
   could not.

**Fonts are the client's, from the client's host or the game itself.** List
each font in `theme.json` in one of two ways. Either `src` is the https address
the file is served from on the client's own domain, or it is a path inside the
game, such as `fonts/acme-sans.woff2`, with the file at that path in the
theme's folder: `publish` sends the file, `theme use` puts it into each game,
and the game serves it from its own address. Never a font service such as
Google Fonts or Adobe Fonts: those see every fan's address before any consent
banner can ask, so `publish` refuses them. Never a Gamestage or Monterosa
address either. `publish` asks the person to declare that the client may use
each font in web games; ask the client, never answer for them, and pass
`--declare-fonts` only once they have said yes. A font the client has not
given you yet: use the library's own Inter until they do.

To change a theme, raise the version in `theme.json`, publish again, and move
each game with `gamestage theme use name@<new version>`. A published version
never changes.

Whichever they choose, the rules that make it a Gamestage game do not change:
the page holds no answers, the Engine decides every result, and every word a
fan reads can be changed by a producer.

## Ask the game's design questions

**Ask these among your first questions, in the same message as the format and
placement, one line each.** A starter is guide code and never decides them, so
a game that is not asked has no logo, a splash that is only its name and a
one-line rules hint by accident. Ask in this order and put the recommendation
first:

1. **Placement.** Where the game runs (see "Ask where the game runs").
2. **Splash.** What shows while the game loads and before play: the game's
   logo, its name in the theme's display face, the organisation's endorsement
   line, a league or partner mark, or nothing beyond the board. The
   organisation's defaults are in `org context`. A splash with an endorsement is
   the game's logo lockup about half the screen wide, centred on the ground colour,
   with the organisation's endorsement under it and no league mark. Use the
   organisation's own lockup files from its profile. Never draw an endorsement
   line or a league mark.
3. **Logo.** The logo is the first screen's clear identity, so it is at
   least half the width of that screen, never a small mark in a corner.
   **When there is already a logo, use it without asking**: the organisation's
   logo in `org context` (its design assets), or the game's Studio Logo
   (`logo_url`, which `create` seeds from the organisation and which the page
   reads as `presentation.logoUrl`). It is the organisation's own file and
   needs no approval: the first screen shows it, centred, at least half the
   screen's width. **When there is none, ask** whether the game should have
   one, and recommend yes: a game with no logo opens on its name in type, the
   same as every other game, and `verify` warns about it. An organisation's
   game takes its logo from the organisation's logo family or an approved
   style, and a person approves it. **Make the logo move with the plugin's
   `logo-animate` skill**: it animates the logo there is, keeping it exactly as
   it is, or makes a title logo when there is no mark to start from, which the
   person approves. Upload its plays-once SVG to Studio as the game's logo
   (Brand, Logo) with `logo` in `splash_show`; the splash and the lobby tile
   read it from there. A horizontal lockup for a header goes in Brand, Logo,
   wide (`logo_wide_url`), which the page reads as `presentation.logoWideUrl`
   (it falls back to Logo); the intro screen always shows Logo. The logo SVG
   may spell the game's name: `verify` reads a name drawn in an image file as
   the logo, not as a copy of `display_name`. The intro screen starts the
   animation when it shows the
   logo, so add no delay to the SVG and no script to restart it. **When the
   game wants its own title look**, more than a logo, give the page a title
   area: an element with `data-gs-splash-title` that the intro screen shows in
   place of the name and logo (the "Intro screen" part of the layout and loading
   chapter). Never restyle `.gs-boot` itself: every deploy rewrites it. **With
   nobody to ask and no logo**, show the game's name in the theme's display
   face, and say in your report that the game has no logo and needs one.
4. **Icon.** The tab, bookmark and home-screen icon. Every game starts with
   its first letter on its colour, which is fine for a first deploy and the
   same idea in every game. **Propose one that says this game at 16px**: a
   flat tile in the game's colour (the theme's, then `primary_colour`) with
   one simple mark, white on a strong colour and near-black on a pale one. A
   letter or two, an emoji, or a one-shape SVG (a ball, a crest outline, a
   trophy) reads at that size; a logo, words or a photo does not. Show the
   person the tile, then run `gamestage favicon --mark <mark>` in the game's
   folder: it writes `favicon.svg`, `favicon-32.png` and a 180px
   `apple-touch-icon.png`, links them from `index.html` and adds
   `theme-color`. It never replaces an icon the person made without `--force`.
   An organisation's game uses its crest or mark when the organisation has a
   single-shape one. `verify` warns about a game still shipping the old
   generic play-shape icon.
5. **Tutorial.** None, a one-line rule, a How to play sheet, or a guided first
   round. Recommend by format and audience: a word guess for people who know
   Wordle gets a one-line rule and a sheet. Use Gamestage UI's `Sheet`,
   `Onboarding`, `TutorialStep` and `CoachMark`, with words from Studio.
6. **Social services.** Ask only about services the workspace's plan includes
   (see "Make the game social").
7. **What next.** What the result screen offers once there is no more to play:
   a list kept in Studio, What Next choosing from the organisation's other
   games, or nothing. Recommend one of the first two (see "Offer the fan
   something next").
8. **Screens.** Whether the game will appear on a big screen (see "Make the
   game social", last paragraph).
9. **Leaderboard.** Whether the result shows where the player came. Recommend
   yes when players score differently on the same round, and no when most would
   tie or the format keeps no score. On a yes, ask whether players may type a
   nickname, or keep the made-up name every player gets (see "Build the game's
   screens").

**Record each answer in your report**, with the choice, the alternative and
what changes if they pick the other. **With nobody to ask**, take the
organisation's default for each, or the recommendation where it has none, and
say in the report that you chose without asking.

## Make the game social

**Offer these once, with the design questions, and only the ones the
workspace's plan includes.** Ask the person which services their plan has, or
open Stage's Usage, then Services, page with them: `gamestage admin features`
is for Monterosa operators and refuses everybody else, so never run it. A
service the plan lacks is named once, plainly, with how to get it, and never
pushed. Build what they accept, inside the host app
when there is one (FanApp, for example) and with the host's identity: pass the
host's token as `identity` to `start()`, so a fan is never asked to sign in
twice.

* **Share card (Hypecard).** The card a fan sends to WhatsApp and other apps.
  Add a Share button on the finish screen that shares the game's link with the
  result text. For a word guess the text is `shareGrid(progress.guesses,
  markColours(game.presentation))` and `progress.share_score`, never the answer.
  A player guess shares a card instead (see "Build a player-guess game").
  The card's picture and words are set in Studio, keyed by `game.projectId`,
  so a producer changes them without a deploy.
* **Comments (Talkbox).** `game.comments` is `null` when comments are off for
  this game, so draw nothing then. Otherwise `list()` reads the thread with no
  sign-in; `canPost()` says whether this fan can write, and `post(text)`,
  `react(id)`, `replies(id)`, `report(id)` and `remove(id)` do the rest. If
  `me()` says the fan has no display name, ask for one with `setName` before
  the first post. Draw the thread with Gamestage UI's `ChatStream`, `Message`,
  `Composer` and `Reactions`, set text with `textContent`, and never let a
  failed read block play: every method answers `null` or an empty list.
* **Loyalty Layer points.** The Engine sends a finished play to the Loyalty
  Layer, so the game awards nothing itself. To show a fan their standing, read
  it: `readLoyalty({ baseUrl, programmeId, identity })` for points and badges,
  and `game.streak()` for the cross-game streak, which a page shows only where
  `proved` is true. Both answer anonymous or `null` for a fan who is not signed
  in. The organisation's `org context` gives the base address and programme.
* **Live Graphics.** If the game will appear on a screen, deploy first, then
  set up the graphic with `gamestage graphic create <game> --template bigscreen`
  (templates in "Put the leaderboard on a screen"), and hand the developer the
  command with `--consent` on it. Never run it with `--consent` yourself.

## Offer the fan something next

**Every game offers suggestions after a round unless the person says no.** They
work on every plan and in `gamestage dev`. Ask which way they want to fill
them, with the two routes side by side:

1. **A list in Studio.** The person names the games, offers or pages, each with
   a title, link, picture, tag and button words. Recommend it for a first game
   or when a person wants to choose. Write it as `suggestions` in
   `gamestage.settings.json`; a producer edits it in Studio afterwards.
2. **What Next.** Rules choose from the organisation's other games, with nothing
   to keep up to date. Recommend it when `list_games` or `gamestage status`
   shows two games or more. Write `services: { suggestions: { from: what_next } }`
   in `gamestage.yaml`, and a Studio list as well: the page shows it when What
   Next has nothing.

**Build the page the same way for both**: call
`game.suggestions({ result })` once when the round ends, and draw the cards
under the result and Play next, in the game's own style. Draw nothing when the
list is empty, heading included. Put the heading in a Studio label such as
`label_suggestions_title`. Set text with `textContent`, reserve the picture's
space (16:9), and count them:
`game.track("suggestion_shown", {})` when drawn, and `suggestion_opened` with the
`url` on a tap only if the first answered `true`.

With no real links yet, use made-up suggestions so the person sees the design,
say in your report that they are made up, and replace them before launch. Never
invent a link that looks real: point them at a page that exists. The chapter is
`gamestage docs suggestions`.

## Build the game's screens

**A starter carries no game UI, so you build the screens.** Build from the
organisation's design system: its theme's tokens, Gamestage UI's components
(`npx gamestage-ui add <name>`) and the format's pattern, never a palette or
component of your own invention. Components that exist today: `Round`,
`Choice`, `Score`, `Timer`, `Status`, `Reward`, `Leaderboard`, `Sheet`,
`Modal`, `Toast`, `Loading`, `EmptyState`, `ErrorState`, `Onboarding`,
`TutorialStep`, `CoachMark`, `Stage`, for a word guess `WordBoard` with
`WordBoardShareGrid`, and for a player guess `PlayerSearch`, `ClueCard`,
`StagedPhoto` and `AttributeMarks` with `AttributeShareGrid`.

**Every game needs these screens**: loading and splash, the board, the finish,
How to play, and an offline state that keeps the board and says the connection
is lost (see "Build the loading state and the reconnection handling"). Move between them as "Move between screens the same way every time"
says. Keep
controls out of the host's insets (see "Ask where the game runs"). Every word
is a Studio setting, never a page constant.

**The finish is one page that scrolls, with nothing held in place.** In this
order: the score, the main action and Share side by side under it, the short
leaderboard, more games, any offer, the links row. Never pin its buttons to the
foot of the screen and never put part of it in a scrolling box of its own: on a
phone that squeezes the leaderboard into a slot a few rows tall. A fixed button
belongs to the round, where the fan presses it again and again. Gamestage UI's
`ResultScreen` does this; pass the leaderboard and the rest as its children.

**Never stack the full leaderboard under the result.** The finish shows the
result, the main action (Play again or Next), Share, and then either a short
board (the top three and the player's own place) or one quieter button,
"Leaderboard". Both open the full board as a tab or a screen of its own, with
the heading, the player's row highlighted, and a way back. Back, and the
device's back button, return to the finish. Move focus to the board's heading
when it opens, and back to the button that opened it when it closes. The words
are Studio labels. The arcade and quiz starters from `gamestage create` already
have a board and a name step: keep theirs.

**In a React game, install the board rather than building it:**
`npx gamestage-ui add game-leaderboard`. Read the scores once, after the round
is over, with `const board = useGameLeaderboard(game.client)`. Draw
`<GameLeaderboard board={board} onOpen={openBoard} />` on the finish and
`<GameLeaderboard board={board} view="full" showTitle={false} />` in the tab or
screen. It shows ranks, scores and times as the Engine sent them, so never sort
them in the page. Add `--overwrite` when the game already has `leaderboard`,
after committing: it replaces edits to those files. For nicknames, set
`identity.nicknames: true` in `gamestage.yaml`, deploy, and pass `nicknames`.
Arcade games do not take typed nicknames. A game that is not React calls
`game.client.getLeaderboard()` and draws its own rows.

**A word guess adds five things, and `WordBoard` already does the first two**:
tiles from the Engine's marks, the used letters with their marks, typing from
the physical and phone keyboards, short-row and refusal messages, and
sizing to its frame down to 360 by 550. Give it a container with a height,
pass the clues and the finish as its children, and do not build your own.

1. **The board comes from the Engine's marks.** Draw one row per guess and one
   tile per letter, coloured by the mark the Engine returned. Never mark a
   guess in the page: the page does not know the answer.
2. **The phone's own keyboard, never an on-screen one.** A word guess uses
   `WordBoard` with `keyboard="system"` and `autoFocus`, and draws no
   on-screen keyboard. A "Tap to type" row raises the phone's keyboard, the
   board resizes above it, and a used-letters strip shows each played letter
   with its best mark. The physical keyboard types into the same row. Pasting
   is accepted only as letters of the right length.
3. **The finish reveals the answer and the picture, only after the round.** The
   picture arrives as `progress.picture` with the answer. Draw it on the finish
   screen and nowhere earlier. The finish holds the result, the picture, Share,
   the streak and when the next round arrives, and it fills the screen: a
   result with the lower half empty is unfinished. The reveal card takes the
   player's team colour and logo where the data offers them (ESPN does, in
   development), and puts no label above the name.
4. **The share grid uses the game's colours**, from `markColours`, as above.
5. **Offline keeps the typed letters.** A guess made offline is not marked, so
   say it is waiting and send it when the connection returns. `WordBoard`
   already shows the offline message: show it once, never a second copy.

**A word guess has one action bar, at the bottom.** It sits just above the home
bar and holds the single action for the screen. The header row above the board
has the host's Close control left, the game's logo centre and help right. Put no
other control over the board, and leave no label above a heading or a name.

### Build a player-guess game

**A game where the fan names a person is a player search, never a letter
board.** The producer picks "The player" in Studio, and "Reserve player" for
the twist; the round arrives with its public list in
`round.challenge.player_search`. Build it from `PlayerSearch`, `ClueCard`,
`StagedPhoto` and `AttributeMarks` (`npx gamestage-ui add player-search
clue-card staged-photo attribute-marks`). None of them marks a guess or holds
the answer, so do not build your own.

1. **Search with the phone's own keyboard.** Map `game.players()` to
   `PlayerSearch`'s `options` (`team_label` becomes `teamLabel`, and `null`
   becomes absent) and send the pick with `game.guessPlayer(id)`. It suggests from two letters, as Sporcle does, and
   tapping a suggestion is the guess. Return guesses only when one player
   matches. Draw no on-screen keyboard and no letter tiles. If you pass
   `PlayerSearch` a `search`, make it `(text) => game.searchPlayers(text)`
   with no `limit`: it ranks a typed surname ("Allen", "Mah") above first names
   and returns eight, and the list scrolls. A shorter list cuts off the player
   the fan meant.
2. **Clue 1 shows before the first guess.** `ClueCard` draws the clues it is
   given, newest first. Each wrong guess earns the next: six clues, obscure to
   obvious. Two things are the page's job, not the component's: centre the clue
   text, in the game and in How to play, and pass only the newest clue with the
   older ones folded behind "Earlier clues · N", so the card never grows the
   screen or scrolls inside itself.
3. **The photo stages come from the server.** `StagedPhoto` draws the URL from
   `game.photo()`: call `game.refreshPhoto()` on load and from `onExpired`. Each
   wrong guess sharpens it one stage. Never blur a photo in CSS and never load a
   sharper stage early: anything that reaches the browser, a fan can open. The
   first stage shows the face shape, hairline and shoulders but not who, and no
   jersey; if it gives the player away, tell the person. Guess dots and points
   sit in the status row under the photo, never on it. **The photo never
   changes size during play.** `StagedPhoto` keeps one shape and size from
   the first frame to the finish; set `--gs-staged-photo-ratio` or
   `--gs-staged-photo-max-height` to change them, and never set `aspect-ratio`
   or `block-size` on its frame, shrink it after a guess, or swap to `compact`
   while the keyboard is open. A photo that shrinks moves everything under it
   and squashes the picture into a strip.
4. **Points fall from 100 to 10 by guess, and each paid assist takes 10.** The
   Engine works them out; the page shows the number it returns and never sums
   its own. The twist costs nothing.
5. **Assists are a labelled capsule above the home bar**: "Clue −10", "Look
   closer −10" and "Twist", words and not bare icons, disabled with a reason
   when they cannot be used. Draw them with `PlayerSearch`'s `assists` prop,
   each `{ id, label, cost, disabled, reason, onPress }`, never pills of your
   own: it puts each label on one line and its cost on the line under it, both
   whole at 14px or more, so "Look closer" never breaks at 375px. A paid one asks first, in a `Sheet` that states the
   cost and what is left ("Another clue for 10 points? This guess is then worth
   70."), then calls `game.clue()` or `game.peek({ x, y })` (from
   `StagedPhoto`'s `onPeek`, once per answer: a twist allows another). After a
   peek, pass `game.photo()?.patch?.url` to `StagedPhoto` as `peekSrc`: the
   server cuts the circle sharper than the photo and it follows the photo as the fan
   guesses, so never cut, zoom or sharpen one in the page. The twist swaps to the reserve with
   `game.play({ operation: { op: "twist" } })`: offer it only after the first
   wrong guess, once a round, and only when the round has a reserve. When
   `round_state.progress.twist_unavailable` is `twist_reserve_guessed`, the fan
   has already guessed the reserve: disable the twist and say why, in words from a
   `label_*` setting. Guesses
   and points carry over, and so do the rows: after a twist
   `round_state.progress.guesses` holds only the moves on the reserve, and the
   moves before it are in `progress.guesses_before_twist`, with their marks
   against the first player. Draw those rows first, a line for the twist, then
   the rest, numbered straight through, so a win reads as `attempts_used`
   ("Got it in 3"), never as the count of rows since the twist. Call all three
   "assists", never "helps".
6. **One scroll area and one bottom dock.** The page is the only thing that
   scrolls. The search field and the assist capsule share one fixed dock at the
   bottom: pass `docked` to `PlayerSearch`. It measures itself and pads the
   page by its own height (`--gs-player-search-dock`), so the last guess row
   always scrolls clear of it. Never pad by a fixed number of your own: the
   dock grows with the assists, a refusal and the fan's text size. No inner
   scrolling box, no field stuck over content. The finish has no dock: its
   buttons sit at the end of the page, in the flow, after the guess rows. The first screen sits at the top, nothing moves after the
   first guess, and two guess rows fit above the dock. Check at 360x640,
   375x667, 375x812, 430x932 and a 1280x700 desktop window.
7. **Floating controls are glass.** The dock, the header buttons and the
   finish's Share use Gamestage UI's glass (the recipe behind `Nav`'s `glass`
   presentation): a frosted capsule over the scene, dark on a dark theme, light
   on a light one. Hover and press use the glass lens, lighter on dark glass,
   never a darker fill. Never a solid full-width bar.
8. **Each column says something new.** `AttributeMarks` draws the Engine's
   marks, newest guess first. Pass no column that restates another (Team exact
   or no beside Division), and explain the arrows in How to play.
9. **How to play is a carousel.** `<Onboarding presentation="screen"
   playLabel={word('label_play')} />`: it takes the whole screen, with each
   step's picture on top, a title and one line, page dots, back and next, and
   Play on the last page. Every step needs a `media` picture, and the picture
   is a small live copy of the game's own component, not art you have to find:
   a `StagedPhoto` at stage 0 for "Name the player", one `AttributeMarks` row
   for the marks, the assists row for the assists. A card with no pictures is
   not a How to play. Under 40 words a page. Show it on a first visit and from
   "?".
10. **The finish keeps the photo.** Full size, cross-fading to sharp, then the
    name, "Got it in N" (never "N/6"), the points worked through, the streak,
    the countdown to the next player, how other fans did, Share and More games.
    A reload after finishing shows today's finished screen, never a fresh game:
    read the round state on load and draw the finish when the round is over.
11. **Share a card, never a text grid.** The finish's Share button calls
    `game.shareResult({ result, highlight, callToAction, streak, footerText,
    title, description, sheet })`, which builds the Hypecard card
    `gs-player-guess-result` and, with `sheet`, shows it with Share and Copy
    link. The client fills the picture (always stage 0, the most blurred), the
    fan's time and the marks (only after more than one guess); the page passes
    the words, all from Studio: `result` ("Got it in 3 guesses"), `highlight`
    (the points), `callToAction` ("Can you name today's player?") and the
    footer that links back to the game. Never the name, never a later stage.
    `sheet` is `{ share, copy, copied, close }`, each a label from Studio
    ("Share", "Copy link", "Link copied", "Close"), with those exact keys: a
    missing label leaves its button out and says so on the console, and a sheet
    with no button to draw opens the browser's own share instead. The card's
    alt text is `result` and `highlight` unless you pass `sheet.imageAlt`.
    It returns null under `gamestage dev`, which has no Studio project.
12. **No third-party hosted art in production.** Team badges and headshots
    from ESPN or any other site are for development. In production use licensed
    art from the customer, served by Gamestage.
13. **Readable by everyone.** Text 14px or larger in play, rows that grow with
    the text size, and one live sentence per guess for a screen reader.
14. **Prove it with the CLI.** With no `practice/round.yaml`, `dev --serve`,
    `verify` and `review` play a stand-in of six made-up players whose photo
    stages the CLI draws. `verify` types two letters, taps a suggestion and
    checks the marks and the photo against the Engine; it does not ask a page
    with no main button to read `play_button_label`. To practise your own
    round, write it whole in `practice/round.yaml` (fields at
    https://gamestage.ai/docs/game-formats#build-a-player-search-game);
    `round push <game>` copies its players into Studio by name. When the
    players or photos are ESPN's, `dev`, `verify` and `round push` say it is
    public data for development only, never production: say so to the person.

## Make every play feel like something happened

**A tap the game does not answer feels broken, even when it worked.** A fan
cannot see the Engine; they see the screen. So every act gets an answer they
can see straight away, the same act gets the same answer every time, and a
settled outcome gets a moment of its own. Build this in from the first round,
not as polish at the end: a flat game reads as a cheap one.

**Answer every tap within 100ms, before the Engine replies.** Press the control
down on pointerdown and show the pick as chosen at once, then wait for the
Engine. Never hold the press until the network answers: the fan reads a late
response as a missed tap and taps again.

**A double tap must never play twice.** Disable the control from the first
tap until the Engine answers. `game.play` gives every play an idempotency key
and returns it as `idempotency_key`, on the result and on a thrown error alike.
To retry a play whose answer never arrived, call `game.play` again with
`idempotencyKey` set to that key: the Engine answers from its receipt with
`outcome: "duplicate"` rather than taking it twice. A retry without the key is
a second play.

**Let a tap cut an animation short.** A celebration or a transition must never
lock the screen until it ends: a tap during it finishes or skips it and does
what the fan asked. Build motion from CSS transitions or the Web Animations
API, which can be reversed mid-way, and never put a play behind a fixed
`setTimeout`.

**The hit area is bigger than the icon.** A 20px icon sits in a 44px target,
with padding rather than a larger drawing, and two targets never touch.

**Give a settled outcome its own moment, in one place.** With Gamestage UI
that is `feedback`, which you install with `npx gamestage-ui add feedback`:

```tsx
<Feedback variant="correct" delta={100} onDismiss={next} />
<Feedback variant="wrong" message={reason} onDismiss={next} />
<Feedback variant="score" delta={50} />
<Feedback variant="reward" label={rewardName} onDismiss={close} />
```

Render it the moment the Engine settles the play, from the Engine's answer
and never from the page's guess, in one slot in the stage's overlay, one at a
time. A right answer pops, a wrong one shakes, points float up beside the
score they changed, and a reward slams in and stays until tapped. Every word
it shows comes from Studio like every other word. Without Gamestage UI, build
the same four moments yourself and keep them as consistent as these.

**Wrap the game in `GameFeelProvider` so the cues play.** `choice`, `button`,
`score`, `streak`, `timer` and `feedback` already ask for their own sound and
haptic cues; nothing plays them until the host installs the runtime:

```sh
npx gamestage-ui add cues sounds
```

```tsx
import { createDefaultSoundAdapter } from './components/gamestage/sound-set'

const cueSounds = createDefaultSoundAdapter()

<GameFeelProvider sound={cueSounds} muted={soundOff} juice="standard">
  <Game />
</GameFeelProvider>
```

`sounds` copies Gamestage UI's own set into `public/gamestage/sfx/`: one sound
per cue, about 150 KB in all, each fetched the first time it plays. Five cues
have three takes (`correct`, `countdown`, `rankUp`, `reward`, `xp`); a game
keeps the first, picks another with `createDefaultSoundAdapter({ pick: {
rankUp: 2 } })`, or rotates them with `{ vary: true }` so a sound heard every
round does not repeat itself exactly. To use the game's own sounds, replace a
file with one of the same name.

`juice` is `none`, `reduced`, `standard` or `maximum`. A lower level trims the
celebration first and never the confirmation of what the fan just did. Give
the fan a sound switch and pass it as `muted`, and never start a sound before
the fan's first tap.

**Without `sounds`, the cues are silent.** The provider plays nothing it has no
file for, so a game that installs only `cues` moves and vibrates but makes no
sound. Vibration works where the browser allows it, which an iPhone does not,
so on an iPhone sound is the only thing a fan feels. A game without Gamestage
UI can still take sounds from the Sound effects group in
[Third-party tools and assets](https://gamestage.ai/docs/third-party), each
with its licence and any credit it needs.

**Every outcome reads without motion or sound.** A fan with reduced motion, the
sound off or colour blindness must still tell right from wrong. `feedback`
changes the word, the mark and the colour as well as the movement, and keeps
the word and the mark under reduced motion. Do the same in anything you build
yourself: honour `prefers-reduced-motion`, and never carry a result on colour
or sound alone.

### Move between screens the same way every time

**A screen change says where the fan is going.** The path is splash, then the
board, then the finish, and each step moves forward: the next screen comes in
from the right or rises from below, and the last one leaves the opposite way.
Going back (from the finish to play again, or closing a screen) runs the same
motion in reverse. A fan who can tell forward from back never wonders where
they are.

**A panel comes over the board, it never replaces it.** How to play, a sheet
of details or a confirmation slides or fades in over the board and leaves
again, and the board underneath stays mounted with its state. Unmounting the
board to show How to play loses the fan's place and replays its entrance when
they come back.

**One motion per change, and keep it short.** A screen change takes 200 to
300 milliseconds, a panel about 200. Animate one thing per change: the screen
moves, or the panel arrives, never both at once with the contents animating
on top. A list that enters staggers 40 milliseconds per row, for at most
eight rows; the rest arrive with the eighth. A press is instant: no easing on
the way down.

**A transition never holds the fan up.** A tap during a screen change finishes
it at once and does what the fan asked. Never gate a control behind a
`setTimeout` that waits for an animation to end.

**Animate `translate`, `scale` and `opacity`, never `transform`.** The frame a
game sits in may already centre the screen with a `transform`, and an animation
that writes `transform` replaces it, so the screen lands off centre. A How to
play panel did exactly that in a live game on 1 December 2026. The separate
`translate` and `scale` properties combine with the frame's own and leave it
alone.

**Under reduced motion, cut or fade.** With `prefers-reduced-motion`, a screen
change is a plain cut or a short opacity fade with no movement, and a panel
appears in place. The order of screens and what each one says stay the same.

**With Gamestage UI, use `screens`** rather than writing your own. Install it
with `npx gamestage-ui add screens`, give its parent a height, and name every
screen:

```tsx
<Screens screen={screen} direction={goingBack ? 'back' : 'forward'} over={rulesOpen ? 'rules' : null}>
  <Screen name="splash">...</Screen>
  <Screen name="board">...</Screen>
  <Screen name="finish">...</Screen>
  <Screen name="rules">...</Screen>
</Screens>
```

Change `screen` to move. `over` names a panel to show over `screen`, which
stays mounted. It already follows every rule above: the new screen is live at
once, a press ends the change, nothing writes `transform`, and under reduced
motion it fades.

**Without Gamestage UI**, use `document.startViewTransition` where the browser
has it and a CSS transition on `translate` and `opacity` where it does not,
with the timings above, and honour `prefers-reduced-motion` the same way.

## Before you draw an asset, check the third-party registry

**When the game needs a sprite, an icon, a sound, a font or a pitch to plot
data on, check [Third-party tools and assets](https://gamestage.ai/docs/third-party)
before you draw or generate one.** It lists open-source tools and CC0 asset
packs that suit a sports fan game, PitchKit for a football pitch and a set of
Kenney packs for interface art, with what each one is, its licence, its cost,
when to reach for it and when to skip it.

**Prefer a listed CC0 or MIT item over drawing your own**, when it genuinely
fits the game. A Kenney UI pack or a PitchKit pitch is tested, licensed and
free; an asset you generate from nothing costs time and still needs a licence
decided for it. The registry says when to skip an entry too: reach past it
when the game needs a look a generic pack cannot give it, such as a licensed
team's actual kit or a producer's brand identity, and say so rather than
forcing a generic sprite onto a brand that owns a better one.

**State the licence when you add something from the list.** CC0 needs no
attribution; a paid tool such as Asset Forge is paid for the app, not for what
you export with it. Both are safe to ship; say which applies so the developer
is never guessing.
**A game with a bottom nav uses the floating pill.** `<Nav presentation="floating">`
from Gamestage UI: a capsule above the home indicator, the current tab showing
its mark and word and the rest their marks alone, each at least 48px. It
reserves its own height, so nothing scrolls out of reach behind it; raise any
sheet or modal above it (it sits at z-index 50). Every tab's word comes from a
Studio setting and stays the tab's accessible name. Give "Privacy settings" a
home in the page's flow with a `data-gs-slot="privacy-settings"` element, on a
Profile screen or at the foot of one, so the client never floats it under the
pill. The starters `create` scaffolds have one screen and no nav; add the
floating one when a game grows a second.

**A game with its own bar at the foot marks it.** A Make picks or Submit bar
below the part of the page that scrolls gets `data-gs-bottom-bar`, and the
client puts the Your progress, Privacy settings and copyright links straight
after it, at the very foot of the screen. Unmarked, the client looks for a bar
that sticks to the foot or sits below the scrolling part, and uses that.

**Every control a fan taps presses, and never selects text.** On an iPhone a
long press on a button otherwise selects its label and shows text handles, and
a raised button does not move, because Safari applies `:active` only once the
page listens for touches. Give every button, answer card and nav item
`user-select: none`, `-webkit-user-select: none`, `-webkit-touch-callout: none`,
`-webkit-tap-highlight-color: transparent` and `touch-action: manipulation`;
press it down on pointerdown and release it on pointerup, pointercancel and
pointerleave; leave a disabled control still. Gamestage UI does all of this, and
every page `gamestage create` scaffolds carries it, so keep it when you restyle.

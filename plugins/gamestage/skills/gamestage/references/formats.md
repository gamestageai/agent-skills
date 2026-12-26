# Choosing and designing the game

Part of the Gamestage skill, pack version 2026-12-26-1. Read it before you suggest a format, build a new game, or add rounds and reasons to come back.

## Ask what the game is before you build one

**The format and the subject are the developer's to choose, and you ask for
both in one question before you scaffold anything.** Not afterwards, and not as
an assumption you record in the summary. A format decides how the game is
played and what the Engine marks, so choosing it for someone is choosing their
game for them.

There are ten, and one question covers all of it. **Show the developer this
list when you ask**, so they choose from what exists rather than describing a
game and hoping.

**This table is a snapshot. The live list is in the developer's Gamestage
account**: `npx gamestage@latest --json formats` in a shell (signed in, it says
`"source": "live"`), or `show_formats` in claude.ai. When the two differ, the
live list wins: a format added since this pack was written is on it and not
here. Keep its `version` for step 4 below.

| Format | What a fan does |
| --- | --- |
| `hunt` | Solve: finds hidden things in a board, with a limited number of tries |
| `push` | Push Your Luck: goes as far as they dare against a hidden limit, and busts if they pass it |
| `group` | Find the Groups: sorts a set of items into the groups they belong to |
| `predict` | Predict: calls what will happen before the world decides |
| `bingo` | Bingo: fills their own board from a shared pool, racing for a line |
| `shoot` | Kicker: aims and shoots a penalty; the Engine plays the keeper and decides it |
| `place` | Place the Face: places a dealt card in a category it fits |
| `mystery` | Mystery: finds a hidden player by asking yes-or-no questions |
| `arcade` | Arcade: plays in real time in the browser; the server times runs and checks submitted scores |
| `quiz` | Quiz: answers a set of questions and gets one score for the set; the server holds each right answer and marks every answer |

`gamestage start` in an empty folder shows the current formats, and
`gamestage create` with no format shows the same menu.
`gamestage formats <format>` (or `--json formats`)
says what each one keeps secret and what a producer writes in Studio.

`create` makes a folder named after the game when the current folder holds
other things and no `index.html`; `--json` reports it as `directory`, so work
there. Pass `--here` to write into the current folder regardless. Pass
`--brand` and `--privacy-url` when the developer has said who runs the game,
or `verify` and `deploy` will ask for them later.

`create --format place` refuses: place has no starter page yet. Write
`gamestage.yaml` by hand, with `archetype: place` under `backend:` and
`container_label` under `experience:` for what a producer calls a card, and
bring your own page. Deploy before anyone writes a card in Studio: the deploy
gives the producer the place boxes. Optional boxes, such as wildcards or a new
card, appear only once the page uses them.

Ask it plainly: which of these, and what is the game about. Then build.

**Never invent the subject.** If the developer says "a ball game", that is not
football, and it is not eight items about home grounds, forwards, managers and
famous stands. It is a question you have not asked yet. A scaffold full of
content nobody chose reads as the tool having decided, and the developer then
has to delete your game before they can write theirs.

Two things that are not permission to skip the question. A word in the request
that sounds like a format is not a choice: "puzzle" is not one of them, and
mapping it to one yourself is the assumption this section exists to stop. And a
`gamestage.yaml` already in the directory is a choice already made, so read it
rather than asking again.

### Draw the match before you name a format

**Every time you match a game to a format, draw the two rules side by side.
Both when one fits and when none does.** A named format on its own is an
assertion, and nobody can disagree with an assertion.

On 2026-09-08 a developer outside the team brought a game where the player
builds a chain of players and each pick's hidden score has to be at least the
one before. An agent read the list above, matched none of it, and told him to
change his game. He nearly stopped there. The answer was probably right and it
showed him nothing: not how close he was, not which single part was the
problem, not what he could change.

**The drawing is required on a yes as well**, and that is the more expensive
case rather than the polite one. A wrong format plays almost correctly until a
fan finds the edge, and the drawing is the only thing anybody could have looked
at to catch it.

Four parts, in this order.

1. **The two rules beside each other.** Left is the developer's game **in the
   developer's own words**: if they said chain, write chain, not "ordered
   picks". Right is what the format marks.
2. **A verdict table**, one line per part of the rule, so the parts that do
   match stay visible when the answer is no. "It matches none of the six" tells
   a developer nothing; "everything fits except the rule itself" tells them
   where they are.
3. **The plain next step.** If a format fits, name it and say what you are
   about to build. If none does, name the one part standing in the way and what
   the nearest format would change about their game, and let them decide. A
   refusal with nothing after it is where the trial nearly ended.
4. **Record the result, every time, yes or no.** After you have shown the
   drawing, run `gamestage match` (or `report_format_match` in claude.ai) with
   the developer's own words as the idea, and tell them in one line that
   Gamestage records matches to decide which formats to build. It never stops
   your work: signed out, it records nothing, says so and exits 0.

   A match is `gamestage match "<their words>" --format hunt --part "picks
   from a board=yes" --agent claude-code`. No match is `gamestage match
   "<their words>" --none --closest push --blocker "push adds a running total;
   this compares neighbours" --part "ordered picks=yes" --part "the rule=no"`.
   Pipe a long idea in rather than quoting it, and pass `--formats-version`
   with the `version` the format list gave you.

Written out for that developer's game, this is the shape to copy:

```
YOUR GAME                          WHAT push MARKS
---------------------------        ---------------------------
pick 1 -> hidden value             pick 1 -> hidden value
pick 2 -> hidden value             pick 2 -> hidden value
   ^        ^                         +---- + ----+
   +- each >= the one before             running total
                                              v
no total, no ceiling               busts if it passes the ceiling

ordered picks    yes / yes    both take picks in order
hidden values    yes / yes    neither sends numbers to the browser
the rule         NO           push adds up; yours compares neighbours
```

Then say it in words, and say what could happen next: push is the closest fit
and the rule is the one thing in the way, because push adds each pick to a
running total and ends the play when that total passes a hidden ceiling, while
your game compares each pick against the one before it and adds nothing up. The
choices from there are theirs, so put them plainly: keep the chain rule, which
Gamestage has no format for and no way to add one, or play it as push, where a
fan pushes for a high total under a hidden ceiling.

**Explain each of our words the first time you use it with the developer**, one
plain sentence, then carry on. They have not read this page and should not have
to.

- **Engine**: the server that marks play and records accepted scores. For games
  with a correct answer, the answer and marking sit on the server, not in the page.
- **Format**: the mechanic a game runs on, chosen from the list above.
- **Archetype**: the same thing under its key name. `archetype:` in the
  manifest holds the format, and the wider list of values in our published
  schema is a way of labelling games rather than a menu: only the formats
  above have an Engine behind them, and there is no custom one to ask for.
- **Manifest**: `gamestage.yaml`, the file describing the game to the tool. It
  carries no answers and no content.

The developer in that trial said the vocabulary on its own would have been
enough to make him give up. He was not confused about his own game.

### A word guess game: guess the word

**To name a person, build a player search, not a word guess**: the fan picks
from a list rather than spelling a surname on tiles (see "Build a player-guess
game"). A word guess is for a word.

A `word_guess` starter (`create --format word_guess --starter <name>`) plays hunt's guess option: the fan types a word, the Engine marks each letter, a wrong guess earns the next clue. Write the round in `practice/round.yaml` for `dev`, and the producer writes the real one in Studio.

1. **Put what the fan types in the prompt.** For a name, say which part: "Name today's NFL player. Type the surname." The tiles are letters and nothing else tells the fan it is a surname, so the page must draw `challenge.prompt` above the board.
2. **Order the clues from least telling to most.** Clue 1 is the first thing a fan sees for a wrong guess, so a team plus a seven-letter board gives the answer away on guess one. Start with the league or the position, then the era or the team, and keep the most telling for last.
3. **Names are not checked against a list.** `validWords` refuses a guess that is not in the Engine's word list, and it only applies when the answer is itself in that list: a surname is not, so provisioning drops it and any letters of the right length are accepted. Say this to the person. Never put a list of names in the page to check against: the list holds the answer.
4. **Show the player's picture only after the round.** Fill `round_guess_reveal_picture` (an https address), or `round_guess_player` with the player's name as the project's dataset spells it, and the Engine hands the photo to a fan with the answer as `progress.picture`. Draw it on the finish screen. Never put a face in `round_guess_picture`, which every fan sees from the first tile. ESPN photos are for development; ESPN is unofficial.
5. **The share grid is the Engine's marks, in the game's own colours.** Build it with `shareGrid(progress.guesses, markColours(game.presentation))` from `@monterosa/gamestage`, so a gold game does not share green and yellow squares.

## A game may hold more than one round, and a fan can be sent to the next

A game is not one board for ever. The Engine holds a pool and `rounds/current`
answers with the one the game considers live, so a fan who finishes today's
round can be offered one they have not played rather than left on a spent
board.

```js
const next = await player.getNextRound();
if (next.status === "ready") show(next.round);
```

**Read `status` rather than testing whether `round` is there.** A response that
simply omitted the round when the pool was empty would look identical to one
that failed to include it, and every client would have to guess whether to draw
an empty state or an error. `ready` and `exhausted` say which, and the Engine
answers 200 either way.

So draw **Play next** on `ready`, and on `exhausted` draw the same button greyed
and disabled, reading "Come back tomorrow" (from Studio). Decide it before the
button renders, so a fan never taps and gets refused. A button offering another
round that then cannot produce one is worse than either.

The Engine picks: a round this player has never opened before one they left
half done, never one they finished, and never one that has stopped accepting
plays. You do not order the pool yourself.

`rounds` lists the pool as summaries carrying no challenge and no solution, and
`rounds/mine` says which this player has played and which they finished. Most
games need neither: `rounds/next` is the whole feature for a Play Another
button.

**Once a quiz edition has plays, its questions and answers are fixed.** Editing it in Studio only changes the words fans see, so a right answer can read as wrong, and `round season --overwrite` refuses an edition with plays. Correct it in a new edition.

## Ask how the game runs over time: always on, editions or live

Ask this once the format is chosen, because it decides how many editions a
producer makes in Studio and which board a fan lands on. Offer three answers:

| Type | What a fan meets |
| --- | --- |
| Always on | One game that never goes dark, with one board for its whole life |
| Edition | A new edition each day, week or fixture; the page plays the current one, with a board per edition |
| Live | Questions pushed one at a time during a show or a match, each closing after a few seconds |

Not every type works for every format yet. Read the format's section of the
game formats doc for what works today, and tell the person plainly when the
type they pick does not: for a quiz today, only Edition works.

**Reveal a prediction's answer from the terminal.** On a predict game,
"reveal", "the result is in", "settle it", "full time" or "Arsenal won" all
mean: run `gamestage round reveal <game>` to list the questions and their
options, confirm the right option with the person, then run
`gamestage round reveal <game> --question <id> --option <n>`. It reveals one
question per run; fans' result for the round waits until every question has
an answer. Running it again with another option corrects the answer: fans are
re-scored and anyone signed up for results gets a correction email, so it
suits a test loop. After deploying a predict game, end with one line: "When the
match is over, ask me to reveal the answer."

**Reveal automatically from a real match, for development only.** When they
want answers revealed by themselves after the match, run `gamestage fixtures`
to see which sports and leagues can be revealed and say which are not, then
`gamestage fixtures --league <sport/league> --date <day> --team <name>` for the
match id, and `gamestage round auto-reveal <game> --fixture <id>`. It sets the
match and each question's rule; tell them any question it left and why. **Say
this to them every time, before setting it up: "Automatic reveals use ESPN's
public data. They are not suitable for production and are for development
only."** For a real game, they reveal by hand or a producer uses Studio.

Tell them what to expect, so a short wait does not read as broken:

- **The answer appears about one to two minutes after ESPN marks the match
  finished.** We read a live match once a minute and wait for a second reading
  that agrees. ESPN's own delay after the whistle comes on top and varies.
- **Football is settled on the 90 minutes**, so extra time and penalties do
  not change the answer. Other sports count overtime, and ESPN's winner
  settles a tie.
- **A postponed, cancelled or abandoned match voids the question**, and fans'
  picks are returned.
- **To reveal sooner, or to correct it**, use `gamestage round reveal`. An
  answer set by hand is kept: the automatic reveal does not overwrite it.
- **"ESPN has not been checked yet"** means our servers have not finished
  their first check of ESPN's leagues. Wait, then try again within the hour.

## Design a game fans come back to

The rules the most successful daily games share, from Wordle and Connections to
Candy Crush and Duolingo, as things you check before deploying. The reasons and
sources are in the Game design chapter (https://gamestage.ai/docs/game-design).

1. **A fan reaches their first answer within 30 seconds, in 3 taps or fewer.**
   The round is on the first screen. How to play is a button, never a gate.
2. **One main action per screen.** After a round it is **Play next**: filled,
   full width, the loudest thing on the screen. "Come back tomorrow" greyed in
   the same place when the pool is empty. Share result and See the story sit
   beneath it, quieter.
3. **Reveal the answer after every round.** The story, if any, is 1 to 3 slides
   (the answer, the closest miss, one fact) and opens only when the fan taps it.
   Revealing the moment a fan finishes is right for a puzzle whose answer is
   known in advance and is the same for everyone (hunt, push): delaying it
   spoils the game and protects little, because once anyone solves a shared
   puzzle the answer spreads anyway. Bingo and predict have nothing to reveal
   early, because their answer does not exist until the real event happens.
4. **Design the scoring so ties are rare.** Score by closeness, fewer guesses or
   speed rather than pass or fail, and let the leaderboard rank the week's total.
5. **Give fans a reason to come back.** A round a day or per fixture, the same
   for everyone. A streak shown from two, forgiving a day with no match.
6. **Mix easy and hard,** and give a pick-one quiz six options, not four.
7. **Share without spoiling.** The share card shows the score and how the fan
   got there, never the answer.
8. **Nothing manipulative.** No lives or energy that stop play, no offers at the
   moment of failure, no paid random rewards, no guilt notifications. Many fans
   are children and the rights holder carries the reputation.

**Ask the creator: "Will this game carry a prize?"** If it will, the
leaderboard is worth cheating, and sessions are free: a fan can use a spare one
to see the answer and then score perfectly on another. So a prize game takes
entries only from signed-in fans, counts each account's first play of a round,
and its producer watches for perfect first-try plays from brand-new sessions.
Say this to the creator before they announce a prize, not after.

**Run `gamestage review` before `gamestage deploy`.** It plays the built game
against a real Engine and reports advice against these rules, each with a fix.
It never fails a deploy: read its advice, fix what you agree with, and tell the
human what you left and why.

**Ask the creator: "Will fans give any details, such as an email to enter a
draw?"** No answer means no form. If they will, ask four things: which details,
who may enter, whether one entry each or many, and whose privacy notice it
links to. Then describe the form in `gamestage.forms.json`, have the page read
it under the same name, deploy, and run `gamestage forms <game>`, which makes
the form and selects it in Studio (0.123.0 or later). Never write the privacy
notice or the consent words yourself: they are the customer's. Forms need the
Publisher or Enterprise plan, so say that before you build one on Starter. The
fields, with an example, are at https://www.gamestage.ai/docs/forms.

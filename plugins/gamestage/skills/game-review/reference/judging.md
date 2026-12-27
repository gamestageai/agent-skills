# Judge and report

## Judges

Use three judges. Each is a fresh agent that did not build the game and does not see the others'
scores. Give each one the pictures, those of the
screens outside play included, the recordings, the quick check report, the three things you
wrote down, and only its own areas.

| Judge | Scores | Reads |
| --- | --- | --- |
| Player | G1 to G9 | `play.md` and `rubric.md`. Plays the game |
| Interface | U1 to U5, U7, U8 | `rubric.md`. Measures sizes, contrast and positions in the page |
| Newcomer | G1, G5, U4, U6 | `rubric.md`, who plays the game and where, and nothing about how it was built |

If you cannot start other agents, take the three parts yourself, one at a time, and write "one
judge" in the report. Read `rubric.md` first and score every area in it, as the three judges
would: one judge changes who scores, not what is scored. If you also built the game, say that too.

## Findings

Each judge returns a score for each of its areas, and its findings in this shape:

```yaml
- area: G2
  embarrassing: false
  where: the board, after a wrong guess, 390 wide
  found: a right and a wrong guess shake the same way for 300ms
  fix: shake on a wrong guess only, and fill the row with the right colour on a right one
  evidence: step-390-motion-win-finish.png
```

"Needs more polish" is not a finding. Name the screen, what is wrong and what to change.

## Check the findings

1. Open the evidence for every finding. Drop the ones it does not show, and count them.
2. Where two judges score the same area, use the lower score. If they are more than one point apart,
   look yourself and say which you kept.
3. Put findings with the same cause together.

## Verdict

| Verdict | When |
| --- | --- |
| Ready | Every area is 4 or above, and nothing is embarrassing |
| Fix first | The lowest area is 3, or an area could not be scored, and nothing is embarrassing |
| Not ready | Any area is 2 or below, or anything is embarrassing, confirmed or not |

## Report

```markdown
# <Game>: <Ready | Fix first | Not ready>

<One sentence: would a stranger play this twice, and why.>

Reviewed <date> at <address or folder>. Played <n> rounds. <three judges | one judge>.

## Scores

Game <total> of <5 for each area scored>. Interface <total> of <5 for each area scored>.

| Area | Score | Why |
| --- | --- | --- |
| G3 Challenge | 4 (judged from play, not measured) | ... |

## Screens outside play

| State | Seen | What a player finds there |
| --- | --- | --- |
| No round open | <picture, "none", or "not seen"> | ... |

## What works

<Two or three things you saw while playing.>

## Fixes, in order

1. **<Area>, <where>**: <what is wrong>. <What to change.> (<evidence>)

## Why a player would come back

<The strongest reasons, the weakest stage, and any pressure to check.>

## Not checked

- <Everything the scripts listed, every area with no score, and findings dropped: how many.>
```

List every state from the quick check's "Screens outside play", by the same name.
List every area, with a score from 0 to 5 or "Not scored" and the reason. Give at most ten fixes, embarrassing ones first. Scores are a judgement by a model:
compare them with this game's last review, never with another game's.

# Scores

Two parts: whether it is a good game (G1 to G9) and whether its interface works for anybody (U1 to
U8). Score each area from 0 to 5. Every score below 4 needs at least one finding that says what
would raise it.

| Score | Meaning |
| --- | --- |
| 5 | A designer you respect would ship it unchanged |
| 4 | Ships after small polish. A player would notice nothing wrong |
| 3 | Works, but is plainly not finished |
| 2 | Works, but a player would notice a fault in the first minute |
| 1 | Gets in the way of playing |
| 0 | Missing or broken |

## The game

| Area | The question | A 5 looks like |
| --- | --- | --- |
| G1 Clarity | Does a first-time player know what to do within five seconds, without reading a paragraph? | The board teaches itself. The one line of instruction is optional |
| G2 Feedback | Does every action answer at once, and say whether it was right? | Selecting, a wrong guess, a right one and the end each have their own clear response |
| G3 Challenge | Is it hard enough to be satisfying and fair enough to finish? | Wrong turns exist and are fair. Most players finish with a mistake or two, and know why they made them |
| G4 Satisfaction | Does success feel good? | A right answer lands with motion and colour. The end is a moment, with a result worth sharing |
| G5 Return | Is there a reason to come back? | The next round, a streak or a score to beat is visible at the end |
| G6 Start and loading | Is the first screen part of the game, rather than a gate in front of it? | The game or a preview of it appears while it loads |
| G7 Touch | Does every touch feel physical and rewarding? | Press, select, wrong, right and finish each have their own response. Nothing fires that the player did not cause |
| G8 Motion | Is motion purposeful, fast and consistent? | Responses take about 150 to 300ms, nothing blocks input, and reduced motion has a still alternative |
| G9 Ease of use | Can it be played one-handed, quickly and without error? | Targets are at least 44px and in thumb reach, a choice can be undone before it is sent, and every response starts inside 100ms |

## The interface

| Area | The question | A 5 looks like |
| --- | --- | --- |
| U1 Hierarchy and layout | Does the eye land on the thing to do next, at every step? | One primary action a screen. Space groups what belongs together. Nothing needed now sits below the fold |
| U2 Reading | Can everything be read at arm's length? | Text is 15px or more, numbers line up in columns, and nothing is cut off, longest real names included |
| U3 Colour and contrast | Does colour carry meaning, and never alone? | WCAG AA contrast, measured on every text and control. A state is also a word, a shape or a position |
| U4 Words | Would a stranger understand every label? | Labels are nouns and verbs a player knows, one name for one thing, and no developer words |
| U5 States | Is every state designed? | Loading, no round open, already played, a slow connection, a failed load, a reload mid-game and a return visit each say what happened and what to do, and lose no progress |
| U6 Journey | Can a player get from the link to the end and on to the next thing? | No step could be dropped, there is a way back, and sign-in, share and next game each do what they say |
| U7 Every screen and input | Does it work at each size, by touch, by keyboard and by screen reader? | It uses the room at 360, 390, 768 and 1280 wide. Focus is visible and in order, and controls are named |
| U8 Identity | Is it one designed thing that could only be this game? | Type, colour, shape and motion come from one idea that belongs to the subject |

## Evidence

- **Measure before you judge.** Give a size, a contrast ratio or a position, never "feels small".
- **Score G7 and G8 from the recordings or from playing.** Still pictures cannot show them.
- **G3 comes from playing.** Play at least three full rounds and lose one on purpose. Write "judged
  from play, not measured" beside the G3 score in the report.
- **Score U5 only from pictures.** Open the picture of every state under "Screens outside play" in the
  quick check, and score the worst one. A state with no picture is "not seen": it cannot raise the
  score, and the report names it. A state the game does not have is "none". With no pictures, U5 is
  not scored.
- **Never score play from a first screen.** If the game could not be played, leave G2 to G5 and G7
  unscored and say why.
- **An area nobody could judge has no score.** Name it under "Not checked".

## Embarrassing findings

Mark a finding **embarrassing** when a player or a customer who saw it would lose confidence in the
game. These are always embarrassing: a control that cannot be read or that misleads, a lost game, and
text below AA contrast. One embarrassing finding makes the game Not ready, whatever the scores.

An embarrassing finding needs a picture, a recording or a measurement that shows it. One seen only in
the code, or in a picture the scripts could not finish, is "embarrassing, unconfirmed". It still
makes the game Not ready until a picture, a recording or a measurement shows it is wrong. Then drop
it, and say so in the report.

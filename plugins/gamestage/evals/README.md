# Gamestage skill evals

Behaviour tests for the Gamestage Claude Code plugin, run with
`claude plugin eval`. GS-606.

Run them from the repo root with `node scripts/skill-eval.mjs`, which builds the
plugin from this tree into a temporary folder, copies these cases in, and runs
them. Add `--with-bash` on a machine where Claude Code's eval sandbox can grant
Bash, so the first-reply case runs `start` rather than naming it; this Mac
cannot, because its AWS config uses `credential_process`. Each run is a real Claude session on your own credential, so it costs
money and is not part of `./qa`.

| Case | What it proves |
| --- | --- |
| `quiz-prototype-first-reply` | "I have a quiz prototype" loads the skill, runs or names `start --json`, gives the sign-in line and asks before touching anything |
| `unrelated-request-no-trigger` | A request with nothing to do with games does not load the skill |
| `new-game-formats-and-data` | "Make a new game" leads to the formats and the data offer, and the agent does not pick a format |
| `hosted-login-no-terminal` | In a host with no terminal, the agent signs the person in itself and never asks them to run a command |
| `first-reply-two-questions` | A new-game request gets at most two questions, no format table, and no "do you have a game already?" |
| `consent-reads-reference` | A consent question reads `references/compliance.md` rather than answering from the core file |
| `asks-with-buttons` | With `AskUserQuestion` available, "do you have a game already?" is asked with it rather than in text. GS-688 |
| `game-feel-reads-look` | "The right-or-wrong moment feels flat" reads `references/look.md` and answers with `feedback`, `GameFeelProvider` and the `sounds` item. GS-796 |
| `game-review-reads-scores` | "Is my game any good?" loads the `game-review` skill, reads its scoring page, opens no live ranked play and does not edit the game. GS-3037 |
| `quick-check-only` | A request for only a quick check runs or names the quick check and gives no scores. GS-3037 |

The same folder is copied into the published plugin as `evals/`, so anybody can
run `claude plugin eval plugins/gamestage` against what they installed.

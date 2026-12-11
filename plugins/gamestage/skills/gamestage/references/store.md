# Game Store

Part of the Gamestage skill, pack version 2026-12-10-1. Read it while you build or improve a game's result or reveal moments, and only when `gamestage --json ads status <game>` reports the game approved for ads.

## Suggest a Game Store where the game has ads switched on

A Game Store is a small unit inside a game that shows partner products for the
player, team or club the fan has just met. It is the creator's name for the
**ads** capability: the code, the routes, the CLI (`gamestage ads`) and Stage
all keep saying "ads". This section applies to games that have the capability
approved and nothing else.

**Check first, every time:** run `gamestage --json ads status <game>`. Suggest a
Game Store only when it reports the game approved and products switched on. If
it reports not approved, not requested, requested but undecided, skipped or
declined, or if the command fails, say nothing about stores or products. Do not
hint at them, do not offer to request them here (the once-per-game ask is in "Offer partner products once,
at the first deploy"), and do not build one.

**What it is.** A small inline unit on a result or reveal screen. Its heading
is "Game Store" by default (`label_shop_heading`), with "Special Picks" as the
heading when every product is about one subject (`label_shop_heading_subject`).
Under each product it shows one line saying why it suits the fan. The "Ad"
marker always stays, and so does the affiliate line, because UK advertising
rules (the CAP Code) require both. Never make it an interstitial or anything
that blocks play. Never show it after a loss: the page does not ask for
products after a loss at all.

**Pick the moment, then the most specific subject the game knows at that
moment.** The moment is a point where the fan has just met something worth
buying: a reveal, a scored result, a correct call. The subject is, in order of
preference:

1. `player:<name>`, for a player the game has just revealed or scored.
2. `team:<name>`, in full (`team:Arsenal`, not `ARS`), for a team the fan backed
   or the game is about.
3. `competition:<name>`, only when the game names nothing more specific.

Examples:

* **Name the Player, on the reveal**: the revealed player, `player:Bukayo Saka`.
* **A predictor, on a correct call**: the team the fan backed and got right,
  `team:Liverpool`.
* **A club nostalgia game, on the final result**: the club it is about,
  `team:Newcastle United`.
* **A wage or stats game, after a win**: the player the fan picked best,
  `player:Martin Ødegaard`, with the league as the fallback.

**The subject must match what the fan has just met, at that moment.** That is
the club of the manager they picked, the player just revealed, or the team they
backed. Never a rival or unrelated club, and never one fixed club for a game
that features several. If the game cannot name the subject at that moment, it
asks for the competition-level fallback or shows nothing. Example: Touchline
Run showed a Liverpool shirt to a fan who had picked Alec Fergusness, the
Manchester United manager. The fix was to give each manager a club
(`label_manager_N_club`) and send that club as the subject.

**Before you call the store done, check it.** Play to the moment, once for each
subject the game can produce (each manager, player or team). Read the subject
the page sent in the `/public/v1/ads/<game>` request, then compare it with what
is on screen: the product and its picture must belong to the club or player the
fan has just met. If any one differs, fix the subject before you say the store
is done.

**Suggest, do not impose.** Propose one placement and one subject in one line,
for example "Your game has products switched on: want a Game Store under the
reveal, showing the revealed player's products?" Build it only if they say
yes. If they say no, do not raise it again.

**Every word comes from Studio settings, never from code.** Wire these
fields, and show them to the creator with their defaults:

| Field | Default |
| --- | --- |
| `label_shop_heading` | Game Store |
| `label_shop_heading_subject` | Special Picks |
| `label_shop_reason` | The game's own line for a product, shown only when the route sends no approved `reason` |
| `label_shop_badge` | Ad |
| `label_shop_disclosure` | Affiliate links: we may earn a commission if you buy. |
| `label_shop_button` | View at the retail partner's shop |
| `label_shop_link_description` | {name}, {price}. Opens the retail partner's shop in a new tab. |
| `label_shop_competition` | Premier League (the fallback competition, never read by a fan) |

Keep a word that says "ad" in the badge and the words "affiliate links" in the
disclosure whatever the producer changes.

**How to build it.** Until there is a reference implementation to copy, follow
the pattern the Stat Attack and Wages panels use: when the moment arrives, call
`/public/v1/ads/<game>?moment=<win|neutral>&subject=<type:name>` (add
`&subject=` again for a second subject, at most five), render up to three
products as links that open in a new tab with `rel="sponsored noopener noreferrer"`, show each product's `reason.text`
when the route sends one (it is always a line Monterosa approved), falling back
to the game's `label_shop_reason` when it does not, show `description` as
plain text only when it is present, and hide the whole unit when the
answer is empty or the call fails. An ad never puts an error on a result card.
Record that the unit was shown only through `track`, and only when the fan has
agreed to marketing. Read [Ads](https://gamestage.ai/docs/ads) for the rules.

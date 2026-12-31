# Consent, measurement and checks

Part of the Gamestage skill, pack version 2026-12-31-2. Read it before the game records anything, before its first deploy, and before you call it finished.

## Name the four moments worth measuring, and nothing else

Analytics needs no work from you. **On the Publisher and Enterprise plans,
once the workspace's Signal switch is on, Monterosa Analytics captures a fan's
activity without a single line in the game**: clicks, views and submissions are
trapped from the page itself and translated, so a game that never calls
anything still reports. The switch is on Stage's Analytics page, or `gamestage workspace signal on`, and a paid
plan leaves it off until somebody turns it on. It is not part of Starter. There
is nothing to switch on in the game. **Monterosa Analytics is paused at the moment**, so tell the
human it reports nothing yet. Do not add a tracking library unless they ask for one.

What that gives them is activity. What it cannot give them is meaning. A trapped
click knows a button was pressed and its label; it does not know the fan went
over the limit, or ran out of guesses on the last one, or came back a second day
and finished. Those are the questions a creator actually asks, and they are the
ones only the game can answer.

So name a few. Four is usually the whole list, and more is worse:

```js
game.track("round_started", { round: round.number });
game.track("round_finished", { outcome: result.outcome, score: result.score });
game.track("attempt_spent", { remaining: state.attempts_allowed - state.attempts_used });
game.track("gave_up", { at: state.progress });
```

**Name the moment, not the mechanism.** `round_finished` with an `outcome`
survives you rewriting the board; `clicked_submit_button_v2` does not, and a
creator reading a chart six months later cannot tell what it meant. The name is
the thing a person would say out loud about their own game.

**Never put a solution in a property.** A tracked event leaves the browser and
goes to a third party. `{ answer: "jokic" }` in an event is the same leak as
`{ answer: "jokic" }` in the page, and everything else this pack says about
keeping solutions server-side applies here unchanged. Send the outcome, never
the thing that decided it.

**Do not gate it on consent yourself.** The client holds one consent gate in
front of every destination, fed by the consent banner described below, and an event refused by it is refused everywhere at
once. A second check in the game is a second thing to get wrong, and a game that
withheld its own events would report less than the fan agreed to.

If the human asks for PostHog or Google Analytics, those are switches on their
Analytics screen rather than code you write: the same captured stream is routed
to them, so turning one on needs no change to the game and no redeploy. Say so
rather than writing an integration.

## Every game asks for consent before it records anything

**A game must ask a fan before anything records them, and `deploy` refuses a
game that does not.** The Gamestage client asks for you: it draws a consent
card with Accept, Reject, Manage preferences and a × the moment the page
connects, whenever nobody has answered yet, in the game's own colours and
type, floating clear of the game's pill nav and pinned main button. The game stays playable underneath it. Leave it on. You write no consent
code.

**Ask the human two things before the first deploy, and put both in
`gamestage.settings.json`**: the brand the banner names as asking
(`consent_brand_name`, e.g. "Arsenal"), and the address of their privacy
policy (`privacy_policy_url`, https). `verify` fails and `deploy` refuses
while either is empty. Never invent either one. Monterosa's name and a
monterosa.co privacy policy belong only to Monterosa's own games, and `verify`
and `deploy` refuse them on any other. `deploy` also opens the page in a
browser and refuses unless a fresh fan sees the banner, which appears once the
page loads the client and calls `start()`. The exception is an organisation
whose own app asks fans for consent: there the game draws no banner, and
`create` says so.

```js
const game = await gamestage.start({
  consentBanner: { settingsIn: document.querySelector("footer") },
});
```

`settingsIn` puts the links row where a fan will find it, such as the Profile
screen or beside a bottom nav. Without it the row goes where the Your progress
link was mounted, else the page's last `<footer>`, else the end of the page.

**The links row is the library's.** One small control, "Privacy and help", opens
"Your progress", "Privacy settings" and "Copyright" sideways on the same line.
The client draws it, sizes and colours it from the page's own text colour, and
keeps it last in its place. Show it on the start and result screens; it does not
have to be on screen during a round. A game never styles or moves these links, and its own controls
never sit below them.
In a Gamestage UI game, use the `consent` component and pass
`consentBanner: false`, because the component draws the same banner itself.

**The fan's answer is one object, `game.consent.record()`**: the categories
`necessary`, `analytics`, `marketing` and `functional`, who decided (`host`,
`fan` or `default`), when, and the producer's policy version. Every gate in the
client reads it: analytics, storage and Monterosa Analytics all wait for a yes.

**An app that embeds the game has usually asked already, and the game then
never asks again.** A Monterosa SDK host calls `setConsentState` from
`@monterosa/sdk-consent-kit` in its own page and the answer reaches the game.
A host without the SDK posts it into the frame:

```js
frame.contentWindow.postMessage(
  { type: "gamestage:consent", categories: { analytics: true, marketing: false, functional: true } },
  new URL(frame.src).origin,
);
```

The host's answer always beats the game's banner.

**The words are the producer's**, in Studio under Wording (`consent_title`,
`consent_accept_label` and the rest), and `consent_policy_version` asks every
fan again when the privacy policy changes. Do not hard code them.

**Never turn the banner off and ask nobody.** `gamestage verify` loads the game
as a new fan and fails it if analytics leaves the page before the fan answers,
if no consent control appears, or if anything is sent after they say no.
`gamestage deploy` runs the same check before it publishes a single file.

## Offer partner products once, at the first deploy

**Ask the human once per game, in the message where you ask whether to ship it
for the first time:** do they want partner products on the result screen,
subject to approval and commercial terms? Say it in those words. Products are
in preview: Monterosa and the retail partner must approve each game, and use is subject
to commercial terms agreed with Monterosa. Never promise them money, a share of
sales or a commission: none is agreed, and [Ads](https://gamestage.ai/docs/ads) says so.

Before asking, run `gamestage --json ads status <game>`. If `asked` is `true`,
the game already has a request or a recorded no, so do not ask again. A game
that is not registered yet answers "No game with id", which means nobody has
asked.

* **Yes.** Ask for the four facts Monterosa and the retail partner need, then run the
  request straight after the first deploy succeeds, because the game has to
  exist in their workspace first:

  ```sh
  gamestage ads request <game> --audience "Club fans in the UK, mostly adults" \
    --where "the club app and website" --countries "United Kingdom" --no-prize
  ```

  Use `--prize` if the game has a prize. Never invent an answer: if they do
  not know where the game will be played, ask. Pass on the two lines the
  command prints, which say where the request is and what happens next.
* **No.** Run `gamestage ads skip <game>` after the deploy, so nobody asks
  again for this game. Do not mention products again unless they do.
* **Not now.** Run nothing, and tell them they can ask later with
  `gamestage ads request <game>` or from Stage.

**Products follow the teams the round names**, by full name (`team:Buffalo
Bills`, not `BUF`), at most five per request. Teams outside the Premier League,
such as NFL and NBA teams, work too: request with `--countries "United States"`
and they are searched in the US catalogue only. A team the game has never named
shows products from the night after it first asks, because the catalogue is
searched overnight.

Nothing about the deploy waits for this, and a request changes nothing a fan
sees until staff approve it. In chat there is no tool for it yet: tell them to
use **Partner products** on the game's Settings tab in Stage instead.

## Offer a game review before the game is shared

When the game plays from start to finish, offer the plugin's `game-review`
skill. It plays the game, finds covered buttons and text that is cut off or too
small, scores the play and the interface, and lists at most ten fixes in order.
It changes nothing. For the measured faults alone, ask it for a quick check.

## Offer the accessibility, security, secrets and privacy checks

**Let `verify` play an arcade run to the end.** It presses the start button
(`data-gamestage-arcade-start`) and waits for the run to end. If a run ends only
when a player does something, such as surrendering, mark the controls that end
it with `data-gamestage-finish`, numbered when it takes more than one press:
`data-gamestage-finish="1"` on the menu button, `data-gamestage-finish="2"` on
its Surrender. `verify` and the live check after a deploy press them in order,
so "the screen shows what the server decided" is proved rather than skipped.
They are ordinary buttons a fan can press too; add nothing that only a test sees.

Gamestage does not test a game's accessibility, security or privacy, and does
not certify them. After its verdict, `verify` lists four checks worth running
and says which the developer has recorded. Offer them before a game goes in
front of fans; do not run one without asking, because installing a skill
changes the developer's machine.

| Check | Run it with |
| --- | --- |
| Accessibility | `npx skills add addyosmani/web-quality-skills@accessibility` |
| Security review | `npx skills add getsentry/skills@security-review` |
| Secrets | `gitleaks detect --source .` |
| Privacy | `npx skills add wshobson/agents@gdpr-data-handling` |

When one has run, record it under `assurance:` in `gamestage.yaml` with `tool`,
`ran_at` (`YYYY-MM-DD`) and `result` (`passed`, `issues_fixed` or
`issues_open`), plus `owner` and `evidence` if the developer gives them. Record
what happened, including open issues: the record is the developer's, it shows
on the game's page in Stage, and it never affects `verify`, `deploy` or the
build stage, so there is nothing to gain by rounding it up. Fields:
`https://gamestage.ai/docs/app-manifest.md`.

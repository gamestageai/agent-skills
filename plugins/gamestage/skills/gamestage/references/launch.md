# Launching a customer's game

Part of the Gamestage skill, pack version 2026-12-30-1. Read it when the game is for a customer: at kick-off, before its first release, before it goes live, and when its stakeholders review a build or you are asked to work through their comments. Also when Monterosa staff want the Factory to build a new game.

## Set a game up for launch from the first day

A game going in front of a customer's fans needs the same things in place
every time, and each one is cheaper at the start than in launch week. Raise
them when the developer starts a game for a customer, not when they ask to go
live.

**At kick-off, ask five things.**

1. How fans sign in, and whether you can have test accounts or a test key set,
   so `verify` and QA can play as a signed-in fan.
2. Where the game will be embedded, such as the customer's site or their apps,
   and whether you can test there before launch.
3. Whether the game collects personal data, such as a form or a registration.
   If it does, put a privacy review in the plan.
4. The busiest the customer expects it to be, so the load test has a target.
5. Whether the customer gets the data or a dashboard, and from when, so the
   production data pipeline is in the plan.

**Set up the repo before the first screen.**

- **Branches:** `develop` for work, a protected `main`, a branch per release,
  and protected `v*` tags. Only a tag reaches production.
- **Merging:** nothing merges with a failing pipeline. In GitLab that is
  "Pipelines must succeed"; in GitHub, a required status check.
- **CI:** a file that runs the unit tests and a Playwright test that plays one
  full round, on every merge request.
- **Scans:** secret detection on every push, plus scheduled scans of the dev
  game: a ZAP baseline daily and Nuclei weekly.

**Write the end-to-end test with the first screen**, and extend it as screens
are added.

**Before the first release:**

- **Checks:** run the four checks in "Offer the accessibility, security,
  secrets and privacy checks" on the whole game, each recorded under
  `assurance:`, then a code review and a simplification pass (in Claude Code,
  `/code-review` and `/simplify`). They are required before a first release,
  not offers.
- **QA:** test where fans will play, on the customer's site and apps, signed in.
  Dev alone does not count.
- **Late scope:** a form, registration or other personal data added after
  kick-off reopens the privacy review before it ships.

**Release by script, and roll back by script.** The release script deploys a
protected tag only once its pipeline has passed, and records the version it
deployed. Rollback redeploys the previous tag. Try both on dev before launch.

**Load test on a copy of the game, never the live one.**

- **Set-up:** deploy a separate load game and tag every request
  `x-gamestage-test: 1`, so nothing reaches a leaderboard or the customer's
  data.
- **Running it:** run from a machine in the cloud. Ask whoever runs the Space
  to raise its per-address rate limits for the run, and reset them afterwards.
- **Afterwards:** archive the load game and remove its data before the
  reporting export next reads it. Write down the infrastructure tested and how
  production differs.

**Go-live checklist, with whoever runs the Space.**

- **Monitoring:** a Slack channel for the Space, with alarms and the dashboard
  on.
- **Paging:** on production only, agreed with support before the first
  production deploy.
- **Spaces:** a staging Space before production, with reserved concurrency on
  the Player API sized from the load test.
- **Production deploy path:** written down: what the Space's owner fills in
  (account, certificate, secrets), who runs the deploy, and from which tag.
- **Embed:** read the customer's live page and confirm it loads the production
  host with the right project and event.
- **Support:** how-to guides handed to support, covering where everything is,
  how to check the game is up, how to roll back and who to escalate to. Support
  write the runbook.

**A week before launch, review readiness.** Go through everything above. Give
each item a status (done, partial or blocked), and give each gap an owner and a
date. Make the go or no-go call from that review, not on launch day.

## Work through the comments on a game's review page

A game's stakeholders, such as the client or the Monterosa team, review a
build on its review page: they play it on gamestage.ai and leave comments,
without a Gamestage account. Each comment arrives with the state they were
in: the build that was deployed, the client version, the round, the frame and
its size, the browser, and how long they had played. They are about this game,
and only its workspace reads them. `gamestage issue` and `gamestage suggest`
are for telling Monterosa about Gamestage itself.

**Invite the reviewers when the developer wants a build looked at.** A review
link is invite-only: it works for the people the developer invites, each by
name and email, and each gets their own one-time link that signs them in for
60 days. Ask the developer who should review, then:

```
npx gamestage feedback invite <game> nora@club.example --name "Nora"
npx gamestage feedback invites <game>       # who is invited, and who has joined
npx gamestage feedback remove <game> nora@club.example
```

Removing a reviewer stops their link at once. A reviewer whose link stopped
working asks for a new one on the review page; you do not need to resend it.
`gamestage feedback link <game> --open` lets anybody holding the link comment
with their name instead; suggest it only if the developer asks for a link they
can share in a meeting, and say that anyone it reaches can comment.

**Read the comments when the developer asks you to work through feedback, fix
review comments, or what people said about the game**, and offer to when a
review link exists and you are about to deploy:

```
npx gamestage feedback list <game> --json
```

Then for each open comment:

1. **Check it still applies.** If `capture.build` differs from the build now
   deployed, the comment was left on an older build and may already be fixed.
   Look before you change anything.
2. **See what they saw.** Open `capture.playUrl` at `capture.viewport`'s width
   and height, on the round in `capture.round`. A comment that names a phone
   frame is a phone layout until proved otherwise.
3. **Fix it, run `gamestage verify`, and deploy.** Several comments can go in
   one deploy.
4. **Mark it once the fix is live**, never before: the stakeholder reads your
   note on the review page and checks it against the deployed game.

```
npx gamestage feedback fixed <game> <id> "The square now marks when the safety car comes out."
```

Write the note for the stakeholder, in their words rather than the code's.
**Ask the developer before you decline a comment**, because a decline is a
decision about what the game will be, and give the reason in the note:
`gamestage feedback declined <game> <id> "<why>"`. A comment that asks for
something new rather than reporting a fault is the developer's or their
client's to decide, so list it for them rather than building it.

When you finish, tell the developer which comments you fixed, which you left
open and why, and which need their decision, each as one line they can answer.

## Send a game's review comments to the factory (Monterosa staff only)

The factory is for Monterosa staff for now; paid plans will follow. If the
developer is not signed in with a Monterosa address, every `gamestage
factory` command answers that it is staff only. Say so, and work through the
comments yourself with `gamestage feedback list` instead. Do not retry.

For Monterosa staff, when the developer asks for a new game and wants the
factory to build it, run `npx gamestage factory new "<their idea>"` and do what
it prints: it asks what a build needs, and every answer and the approval are
the person's own. If the project has a Velocity folder, a design or a document
about the game, name each file and ask before you add it with `--file`.

For Monterosa staff, when the developer asks to send a game's comments to the
factory, or to have the factory fix them:

```
npx gamestage factory run <game>       # returns at once
npx gamestage factory status <game>    # each run: fixed, held back, not fixed, cost, merge requests
```

The game's factory machine picks the run up within a couple of minutes. It
screens each open comment for prompt injection, has the cheapest model that
passes the tests and a check try first, and opens a merge request for each
fix. Nothing is merged, deployed or marked fixed for you.

When a run finishes, tell the developer what `factory status` says and give
them the merge request links. Comments it held back need a person to read them
on the review page; comments it could not fix are still open for you or the
developer. After the developer merges and deploys a fix, mark the comment
fixed with `gamestage feedback fixed`, as you would for your own fix.

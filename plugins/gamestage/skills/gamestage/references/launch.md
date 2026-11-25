# Launching a customer's game

Part of the Gamestage skill, pack version 2026-11-24-2. Read it when the game is for a customer: at kick-off, before its first release, and before it goes live.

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

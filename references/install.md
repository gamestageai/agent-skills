# Installing and staying current

Part of the Gamestage skill, pack version 2026-12-31-3. Read it when the person asks how to install or update Gamestage, or this copy may be stale.

## Install this pack

```sh
npx skills add https://gamestage.ai/skill
```

Choose the coding agent and where to install the skill. Run
`npx gamestage@latest start` to check the folder and sign-in.

**In the Claude app**, on the web or the desktop, there is no terminal: the
person adds the Gamestage plugin, which brings this pack and the connector
together. If you are in that chat and `list_games` is among your tools, they
have it already: install nothing.

1. In Claude, open Customize, then Plugins, then Add, then Add marketplace.
2. Paste `gamestageai/agent-skills`, press Sync, then install Gamestage.
3. Start a new chat. They sign in to Gamestage when Claude asks.

If Gamestage cannot make games in Claude, their copy of the plugin may be out of
date: remove Gamestage under Customize, then Plugins, and install it again from
the marketplace.

If they cannot add plugins, the connector alone gives Claude the tools but not
this pack, so it guesses more: Customize, then Connectors, add
`https://gamestage.ai/mcp`. Custom connectors need a paid Claude plan.

## First, check this pack is current

**In a shell, check your copy each time you start work with Gamestage.**
Fetch the current digest before following the installed instructions.

```sh
curl -fsSL https://gamestage.ai/agent.md | grep -m1 "Pack digest"
```

Compare the result with the `Pack digest` line at the top of the installed
`SKILL.md` or Gamestage instruction block. If they match, carry on. The digest
tracks the pack's words, even within the same day.

If the installed digest differs or is missing, follow these steps in order.

1. **Fetch the release notes and read what changed since your version.**

   ```sh
   curl -fsSL https://gamestage.ai/agent-changelog.md
   ```

   Show the creator the entries newer than their installed pack version,
   including any later revisions on the same day.

2. **Tell the creator which copy needs updating.** For a skill installed
   with `npx skills add`, suggest these commands. The creator should choose
   the same agent and installation location.

   ```sh
   npx skills add https://gamestage.ai/skill
   npx gamestage@latest start
   ```

   For instructions in `AGENTS.md`, `GEMINI.md` or a Cursor rule, ask the
   creator to rerun the Gamestage installer and approve the files to update.

3. **Use the current instructions from `https://gamestage.ai/agent.md`.**

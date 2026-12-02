---
name: refactor
description: Find the single highest-value refactor across a feature's full bounds through one lens — architecture (default), shrink, extract, consolidate, or decouple — have a subagent plan it, then orchestrate the build across subagents and validate it. Stops for sign-off after the proposal and after the plan. Trigger on `/refactor <feature>`, "highest value refactor for X", "best refactor for X", "make X smaller", "what in X should be a shared module", "where is X's job done several ways", "untangle X from Y". `/architect` wins when the ask is a from-scratch ideal-shape audit or a greenfield design; this skill wins when the ask is one concrete refactor carried through to a build. User-invoked only.
disable-model-invocation: true
argument-hint: '[<feature>] [--lens architecture|shrink|extract|consolidate|decouple] [--w [--m | --b <branch>]]'
arguments:
  - name: feature
    description: The feature whose full bounds get assessed.
  - name: --lens
    description: The question Step 1 asks of the feature. Default `architecture`.
  - name: --w
    description: Build on a new branch in a fresh worktree instead of on the current branch in the user's checkout.
  - name: --m
    description: Cut a new branch from `master` and build on it — in the user's checkout, or in a fresh worktree with `--w`.
  - name: --b
    description: Check out `<branch>` in the user's checkout and build on it; with `--w`, cut a new branch from it in a fresh worktree.
lastUpdated: 2026-12-01T00:00:00Z
---

## Args

- **`<feature>`**: required unless the conversation already settled the change (see [Orchestration](#orchestration)). Scope is the feature's full bounds, not just the files named.
- **`--lens <lens>`**: one of the lenses in `step-1.md`. Default `architecture`. Without the flag, an ask whose wording matches one lens's question ("make the shop smaller") uses that lens.
- **Where**: by default, build in the user's checkout on its current branch. Cut no new branch.
- **`--w`**: cut a new branch off the base and build in a new worktree. Never touch the user's checkout.
- **Base** (`--w`): the branch checked out in the user's checkout when the skill is invoked. **`--m`** uses `master` instead; **`--b <branch>`** uses `<branch>`. Pass at most one.
- **`--m` without `--w`**: cut a new branch off `master` in the user's checkout and build on it.
- **`--b <branch>` without `--w`**: `git checkout <branch>` in the user's checkout and build on it. Cut no new branch.
- **Checkout blocked**: if the user's uncommitted edits block a checkout, stop and report — never stash, discard, or force them.

## Orchestration

You run three steps and stop for sign-off after steps 1 and 2.

**Enter at Step 2 when the conversation already settled the change.** If, before invocation, this
session discussed a concrete change and the user agreed to it, that agreement is the signed-off
proposal: skip Step 1, write the change up as `<proposal>` in the conversation's own terms, and
dispatch Step 2. `<feature>` is then optional. A bare `/refactor` with nothing settled in the
conversation is an error, not a guess at a feature. Pass each brief file in this skill's
directory to its subagent verbatim, filling only its placeholders. Add no framing of your own, and
never mention a later step to a subagent.

## Step 1 — Propose

Dispatch one subagent with `step-1.md`, filling `<feature>` and `<lens>`. Present its proposal
unedited and stop for sign-off. Send any question about the proposal to that same subagent.

## Step 2 — Plan

Dispatch one subagent with `step-2.md`, filling `<proposal>` with the signed-off proposal and
`<plan-path>` with a new file path outside the repo. Present its summary unedited and stop for
sign-off.

## Step 3 — Build

Set up where the build happens per [Args](#args). Orchestrate the build across
subagents from the plan file, then validate the finished build. Report and stop.

## Follow-ups

After the report, the user may reply with either flag, in any order.

- **`--merge`** (`--w` only): run `git status --short` in the worktree; anything uncommitted stops the move and gets reported. Remove the worktree, then `git checkout <branch>` in the user's checkout. If the checkout's uncommitted edits block the checkout, stop and report — never stash, discard, or force them.
- **`--dev`**: start `vp dev` from wherever the branch is checked out at that moment. In a worktree, run `vp install` there first and invoke that worktree's own `./node_modules/.bin/vp`.

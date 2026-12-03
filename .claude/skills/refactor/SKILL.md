---
name: refactor
description: Find the single highest-value refactor across a feature's full bounds through one lens — architecture (default), shrink, extract, consolidate, or decouple — then plan, build, and review it. Stops for sign-off after the proposal, the plan, and Greptile's review triage. Trigger on `/refactor <feature>`, "highest value refactor for X", "best refactor for X", "make X smaller", "what in X should be a shared module", "where is X's job done several ways", "untangle X from Y". `/architect` wins when the ask is a from-scratch ideal-shape audit or a greenfield design; `/build` wins when the change is already agreed or comes from an epic; this skill wins when the refactor itself still has to be found. User-invoked only.
disable-model-invocation: true
argument-hint: '<feature> [--lens architecture|shrink|extract|consolidate|decouple] [--w [--m | --b <branch>]]'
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
lastUpdated: 2026-12-03T00:00:00Z
---

## Args

- **`<feature>`**: required. Scope is the feature's full bounds, not just the files named.
- **`--lens <lens>`**: one of the lenses in `step-1.md`. Default `architecture`. Without the flag, an ask whose wording matches one lens's question ("make the shop smaller") uses that lens.
- **`--w` / `--m` / `--b <branch>`**: where the build happens → [`plan-build`](../plan-build/core.md#where).

## Step 1 — Propose

Dispatch one subagent with `step-1.md` verbatim, filling only `<feature>` and `<lens>`, and never
mention a later step to it. Present its proposal unedited and stop for sign-off. Send any question
about the proposal to that same subagent.

## Then

Read [`plan-build/core.md`](../plan-build/core.md) and run it with the signed-off proposal as
`<proposal>`, no `<record>`, and this invocation's where-flags.

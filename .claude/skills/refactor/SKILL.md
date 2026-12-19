---
name: refactor
description: Find the single highest-value architecture refactor — the change that most improves a feature's boundaries, layering, and data flow — across the feature's full bounds, then plan, build, and open a PR for it. With `--epic`, the bounds are what a Notion epic has already built, minus its planned work, and the build is recorded on the Task Board. Stops for sign-off after the proposal, the plan, and the build. Trigger on `/refactor <feature>`, `/refactor --epic <epic>`, "highest value refactor for X", "best refactor for X", "refactor what's built of <epic>". `/architect` wins when the ask is a from-scratch ideal-shape audit or a greenfield design; `/build` wins when the change is already agreed, and `/build --epic` builds an epic's next planned bite where `/refactor --epic` reshapes what the epic has already built; this skill wins when the refactor itself still has to be found. User-invoked only.
disable-model-invocation: true
argument-hint: '[<feature>] [--epic <epic>] [--w [--m | --b <branch>]]'
arguments:
  - name: feature
    description: The feature whose full bounds get assessed. Required without `--epic`; with it, narrows the scope to where the feature overlaps the epic's built part.
  - name: --epic
    description: The Epic Board epic, by name or URL, whose already-built part gets assessed, excluding its planned work.
  - name: --w
    description: Build on a new branch in a fresh worktree instead of on the current branch in the user's checkout.
  - name: --m
    description: Cut a new branch from `master` and build on it — in the user's checkout, or in a fresh worktree with `--w`.
  - name: --b
    description: Check out `<branch>` in the user's checkout and build on it; with `--w`, cut a new branch from it in a fresh worktree.
lastUpdated: 2026-12-19T00:00:00Z
---

## Args

- **`<feature>`**: required without `--epic`. Scope is the feature's full bounds, not just the files
  named.
- **`--epic <epic>`**: scope is what the epic has already built, as `step-1-epic.md` defines it.
  Resolve the epic the way [`/build --epic`](../build/SKILL.md#args) does.
- **`--w` / `--m` / `--b <branch>`**: where the build happens → [`plan-build`](../plan-build/core.md#where).

## Step 1 — Propose

Without `--epic`, dispatch one subagent with `step-1.md` verbatim, filling only `<feature>`.

With `--epic`, first run `/build`'s [Close merged builds](../build/SKILL.md#from-an-epic) step on
the epic. Then dispatch one subagent with `step-1-epic.md` verbatim, filling only `<epic-url>`,
`<feature>` — the feature as given, or `none` — and `<base>`, the build's base branch resolved per
[`plan-build`](../plan-build/core.md#where).

Never mention a later step to the subagent. Present its proposal unedited and stop for sign-off.
Send any question about the proposal to that same subagent.

## Record — `--epic` only

On sign-off, create the build record per
[`epic-authoring`](../../rules/epic-authoring.md#build-records) from the proposal's one-line
refactor, its `Done when` lines, and its `Shape` edits as `Reshapes`, then read it back. When a
later step changes what the refactor does to `Shape`, update the record's `Reshapes` and read it
back.

## Then

Read [`plan-build/core.md`](../plan-build/core.md) and run it with the signed-off proposal as
`<proposal>`, the build record as `<record>` (`--epic` only), and this invocation's where-flags.

---
name: refactor
description: Find the single highest-value architecture refactor — the change that most improves a feature's boundaries, layering, and data flow — then plan, build, and open a PR for it. The bounds are what a Notion epic has already built, minus its planned work, the build is recorded on the Task Board, and the epic is kept in sync throughout; with `--feature` and no epic, they are that feature's full bounds. Stops for sign-off after the proposal, the plan, and the build. Trigger on `/refactor <epic>`, `/refactor --feature <feature>`, "highest value refactor for X", "best refactor for X", "refactor what's built of <epic>". `/architect` wins when the ask is a from-scratch ideal-shape audit or a greenfield design; `/build` wins when the change is already agreed, and `/build <epic>` builds an epic's next planned bite where `/refactor <epic>` reshapes what the epic has already built; this skill wins when the refactor itself still has to be found. User-invoked only.
disable-model-invocation: true
argument-hint: '[<epic>] [--feature <feature>] [--w [--m | --b <branch>]]'
arguments:
  - name: epic
    description: The Epic Board epic, by name or URL, whose already-built part gets assessed, excluding its planned work. Required without `--feature`.
  - name: --feature
    description: The feature whose full bounds get assessed, with no epic. With an epic, narrows the scope to where the feature overlaps the epic's built part.
  - name: --w
    description: Build on a new branch in a fresh worktree instead of on the current branch in the user's checkout.
  - name: --m
    description: Cut a new branch from `master` and build on it — in the user's checkout, or in a fresh worktree with `--w`.
  - name: --b
    description: Check out `<branch>` in the user's checkout and build on it; with `--w`, cut a new branch from it in a fresh worktree.
lastUpdated: 2026-12-30T00:00:00Z
---

## Args

- **`<epic>`**: scope is what the epic has already built, as `step-1-epic.md` defines it
  → [Resolve the epic](../epic/core.md#resolve-the-epic).
- **`--feature <feature>`**: without an epic, scope is the feature's full bounds, not just the files
  named; with one, it narrows the epic's scope to that feature.
- **Neither**: stop and ask for one.
- **`--w` / `--m` / `--b <branch>`**: where the build happens → [`plan-build`](../plan-build/core.md#where).

## Sync — `<epic>` only

[Keep the epic in sync](../epic/core.md#keep-the-epic-in-sync) from the first step through the last
follow-up. This refactor's own `Shape` edits stay out of `Shape` until its build merges:

- **Settled before the record exists** → hold the edit for the record's `Reshapes` lines.
- **Settled after** → send it as a settled line marked `Reshape`.

## Step 1 — Propose

Without an `<epic>`, dispatch one subagent with `step-1.md` verbatim, filling only `<feature>`.

With an `<epic>`, first have [the epic agent](../epic/core.md#the-epic-agent) close its merged
builds, and wait for it. Then dispatch
one subagent with `step-1-epic.md` verbatim, filling only `<epic-url>`, `<feature>` — the feature as
given, or `none` — and `<base>`, the build's base branch resolved per
[`plan-build`](../plan-build/core.md#where).

Never mention a later step to the subagent. Present its proposal unedited and stop for sign-off.
Send any question about the proposal to that same subagent.

## Record — `<epic>` only

On sign-off, have [the epic agent](../epic/core.md#the-epic-agent) create the build record from the
proposal's one-line refactor, its `Done when` lines, and its `Shape` edits as `Reshapes`, and wait for
its ID.

## Then

Read [`plan-build/core.md`](../plan-build/core.md) and run it with the signed-off proposal as
`<proposal>`, the build record as `<record>` (`<epic>` only), and this invocation's where-flags.

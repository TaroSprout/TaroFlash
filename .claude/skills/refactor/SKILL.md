---
name: refactor
description: Find the single highest-value architecture refactor — the change that most improves a feature's boundaries, layering, and data flow — then plan, build, and open a PR for it. The bounds are what a Notion epic has already built, minus its planned work, and the epic is kept in sync throughout; with `--feature` and no epic, they are that feature's full bounds. Runs beside other jobs in its own worktree and cleans up once the PR closes. Stops for sign-off on the proposal and the plan, then opens the PR and shows the running build. Trigger on `/refactor <epic>`, `/refactor --feature <feature>`, "highest value refactor for X", "best refactor for X", "refactor what's built of <epic>". `/architect` wins when the ask is a from-scratch ideal-shape audit or a greenfield design; `/build` wins when the change is already agreed, and `/build <epic>` builds an epic's next planned bite where `/refactor <epic>` reshapes what the epic has already built; `/scout` wins for settling what an epic leaves undecided; this skill wins when the refactor itself still has to be found. User-invoked only.
disable-model-invocation: true
argument-hint: '[<epic>] [--feature <feature>]'
arguments:
  - name: epic
    description: The Epic Board epic, by name or URL, whose already-built part gets assessed, excluding its planned work. Required without `--feature`.
  - name: --feature
    description: The feature whose full bounds get assessed, with no epic. With an epic, narrows the scope to where the feature overlaps the epic's built part.
lastUpdated: 2027-01-01T00:00:00Z
---

## Args

- **`<epic>`**: scope is what the epic has already built, as `step-1-epic.md` defines it
  → [Resolve the epic](../epic/core.md#resolve-the-epic).
- **`--feature <feature>`**: without an epic, scope is the feature's full bounds, not just the files
  named; with one, it narrows the epic's scope to that feature.
- **Neither**: stop and ask for one.

## First

[Start the job](../job/core.md#start).

## Sync — `<epic>` only

[Keep the epic in sync](../epic/core.md#keep-the-epic-in-sync) from the first step through the last
follow-up. A rule whose wording this refactor makes wrong keeps that wording until its build merges:

- **Settled before the record exists** → hold the new wording for the record's `Reshapes` lines.
- **Settled after** → send it as a settled line marked `Reshape`.

## Step 1 — Propose

Without an `<epic>`, dispatch one subagent with `step-1.md` verbatim, filling only `<feature>`
and `<base>`.

With an `<epic>`, first [check for merged builds](../epic/core.md#merged-builds), and wait for the epic
agent only if you dispatched it. Then dispatch one subagent with `step-1-epic.md` verbatim, filling only
`<epic-url>`, `<feature>` — the feature as given, or `none` — and `<base>`.

Never mention a later step to the subagent. When its refactor touches what another job is changing,
ask it for the next-best one that doesn't. [Stop](../job/core.md#stops) with the refactor it
proposes, giving why it is worth the most under what changes. Send any question about the proposal
to that same subagent.

On approval, name the session. The `<record-lines>` are the proposal's one-line refactor, its
`Done when` criteria, and, with an `<epic>`, its `Reshapes` lines, and as `Delivers` any rule in
`Not built` or `Sign-off` it finishes.

## Then

Read [`plan-build/core.md`](../plan-build/core.md) and run it with the approved proposal as
`<proposal>`, `<base>`, and `<record-lines>` of kind `Refactor`.

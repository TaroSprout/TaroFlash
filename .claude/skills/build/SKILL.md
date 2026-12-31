---
name: build
description: Plan, build, and open a PR for the next bite of a Notion epic, which this skill scopes first to one reviewable PR (≤600 added lines with tests) and keeps in sync through the build — or, with `--chat`, for a change already settled in this conversation. When nothing left in the epic is buildable yet, it settles the undecided or unspecified items with the user first, one at a time, measured against the epic's `Shape`. Runs beside other jobs in its own worktree and cleans up once the PR closes. Stops for sign-off on the scope (epic only) and the plan, then opens the PR and shows the running build. Trigger on `/build <epic>`, "next bite of <epic>", "what's next on <epic>", and on `/build --chat`, "build what we discussed", "build that". `/refactor` wins when the refactor itself still has to be found, and `/refactor <epic>` reshapes what an epic has already built where `/build <epic>` builds its next planned bite; `/jam` wins for open-ended work on an epic; `/architect` wins for an ideal-shape audit or greenfield design. User-invoked only.
disable-model-invocation: true
argument-hint: '<epic> | --chat'
arguments:
  - name: epic
    description: The Epic Board epic, by name or URL, to scope the next build from. Required without `--chat`.
  - name: --chat
    description: Build the change this conversation settled, instead of scoping one from an epic.
lastUpdated: 2026-12-31T00:00:00Z
---

## Args

- **`<epic>`**: scope the next build from this epic → [Resolve the epic](../epic/core.md#resolve-the-epic).
- **`--chat`**: the change this conversation discussed and the user agreed to. Nothing settled in
  the conversation is an error, not a guess.
- **Neither, or both**: stop and ask which one.

## First

[Start the job](../job/core.md#start).

## From the conversation

Write the agreed change up as `<proposal>` in the conversation's own terms, name the session, and go
to [Then](#then) with no `<epic-url>`. Its `<record-lines>` are a title in product terms and the
`Done when` criteria the conversation agreed.

## From an epic

1. **Close merged builds** by dispatching [the epic agent](../epic/core.md#the-epic-agent), and wait
   for it.
2. **Scope.** Dispatch one subagent with `scope.md` verbatim, filling only `<epic-url>`, `<base>`,
   and `<taken>` — one line per area another job touches, or `none` — and never mention a later step
   to it. When it reports no build, name each neighbour's part it listed, the part's epic, and any
   build of it in progress, then go to Settle when it listed fog and end the run when it didn't. When it scoped the build on an open PR's branch, that branch is
   `<base>` from here on. [Stop](../job/core.md#stops) with what the build is and why it comes next,
   plus one line on the blocked pieces ahead of it and what they wait on. Answer questions
   about the scope yourself, asking that same subagent for whatever its summary doesn't hold.
3. **Settle** — only when Scope reported fog and no build. Talk it through with the user
   yourself, one fog item per message, in the order Scope ranked them:
   - **Each message holds** what is undecided and why the next build needs it, the options with how
     each moves the feature toward `Shape`, and your recommendation set apart from the options. Fog
     about copy follows the copy rule in [`CLAUDE.md`](../../../CLAUDE.md).
   - **An unchecked `Decided` item comes up only when it is in the blocking fog.**
   - **Never settle a mock that is missing or isn't `Ready for dev` in chat** — name it and what waits
     on it, and leave it to the user. When only mocks still block, end the run.
   - **Send each answer to the epic** per
     [Keep the epic in sync](../epic/core.md#keep-the-epic-in-sync).
   - **Stop settling** once every blocking item has an answer and the epic agent has written them all.
     Ask the user to check the new `Decided` items, then send the scope subagent back to re-read the
     epic and scope again — it may report fog again, which Settles again.
   - **The user may end the run at any item.** Report what was settled and what still blocks; no
     record, no build.
4. **Record lines.** On approval, name the session, then ask the scope subagent for the build as one
   line in product terms, its product-observable `Done when` criteria, one pass/fail line each, the
   `Decided` items the build delivers in full, checked or not, each verbatim, and what it leaves for later builds, one
   line each with why it waits. The first three are `<record-lines>`; the record itself waits for the
   plan's approval.
5. **Hand over** the approved scope, with its leaves-for-later lines, as `<proposal>`, and the epic's
   URL as `<epic-url>`.

## Then

Read [`plan-build/core.md`](../plan-build/core.md) and run it with `<proposal>`, `<base>`,
`<record-lines>` of kind `Build`, and `<epic-url>`. With an `<epic>`,
[keep the epic in sync](../epic/core.md#keep-the-epic-in-sync) from the first step through the last
follow-up.

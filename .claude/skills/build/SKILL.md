---
name: build
description: Plan, build, and open a PR for the next bite of a Notion epic, which this skill scopes first to one reviewable PR (≤600 added lines with tests) and keeps in sync through the build — or, with `--chat`, for a change already settled in this conversation. When the epic's next piece waits on undecided or unspecified items, it settles them with the user first, one at a time, measured against the epic's `Shape`. Stops for sign-off after the scope (epic only), the plan, and the build. Trigger on `/build <epic>`, "next bite of <epic>", "what's next on <epic>", and on `/build --chat`, "build what we discussed", "build that". `/refactor` wins when the refactor itself still has to be found, and `/refactor <epic>` reshapes what an epic has already built where `/build <epic>` builds its next planned bite; `/jam` wins for open-ended work on an epic; `/architect` wins for an ideal-shape audit or greenfield design. User-invoked only.
disable-model-invocation: true
argument-hint: '<epic> | --chat [--w [--m | --b <branch>]]'
arguments:
  - name: epic
    description: The Epic Board epic, by name or URL, to scope the next build from. Required without `--chat`.
  - name: --chat
    description: Build the change this conversation settled, instead of scoping one from an epic.
  - name: --w
    description: Build on a new branch in a fresh worktree instead of on the current branch in the user's checkout.
  - name: --m
    description: Cut a new branch from `master` and build on it — in the user's checkout, or in a fresh worktree with `--w`.
  - name: --b
    description: Check out `<branch>` in the user's checkout and build on it; with `--w`, cut a new branch from it in a fresh worktree.
lastUpdated: 2026-12-29T00:00:00Z
---

## Args

- **`<epic>`**: scope the next build from this epic. Resolve a name against the Epic Board
  (→ [`task-board-schema`](../../rules/task-board-schema.md)); more than one match stops and asks.
- **`--chat`**: the change this conversation discussed and the user agreed to. Nothing settled in
  the conversation is an error, not a guess.
- **Neither, or both**: stop and ask which one.
- **`--w` / `--m` / `--b <branch>`**: where the build happens → [`plan-build`](../plan-build/core.md#where).

## From the conversation

Write the agreed change up as `<proposal>` in the conversation's own terms, then go to
[Then](#then) with no `<record>` or `<epic-url>`.

## From an epic

1. **Close merged builds.** For each of the epic's build records in `Review`, find its PR with
   `gh pr list --state merged --search "TARO-<ID> in:title"`. For a merged one, first retire the
   `Decided` items its record delivers and apply its `Reshapes` to `Shape`, per
   [`epic-authoring`](../../rules/epic-authoring.md#tabs), and read the epic back; only then set `Status` `Done` and `Finished Date` to its merge date, read
   back per [`task-board-schema`](../../rules/task-board-schema.md), so a failed retire is retried
   on the next run. Name each retired item and `Shape` edit in one line in your next report.
2. **Scope.** Dispatch one subagent with `scope.md` verbatim, filling only `<epic-url>` and `<base>`
   — the build's base branch, resolved per [`plan-build`](../plan-build/core.md#where) — and never
   mention a later step to it. When it reports fog instead of a build, go to Settle. Otherwise
   present your own summary of its scope per
   [`response-authoring`](../../rules/response-authoring.md) and stop for sign-off. Answer questions
   about the scope yourself, asking that same subagent for whatever its summary doesn't hold.
3. **Settle** — only when Scope reported fog. Talk it through with the user yourself, one fog item
   per message, in the order Scope ranked them:
   - **Each message holds** what is undecided and why the next build needs it, the options with how
     each moves the feature toward `Shape`, and your recommendation set apart from the options. Fog
     about copy follows the copy rule in [`CLAUDE.md`](../../../CLAUDE.md).
   - **An unchecked `Decided` item comes up only when it is in the blocking fog.**
   - **Never settle a mock that is missing or isn't `Ready for dev` in chat** — name it and what waits
     on it, and leave it to the user. When only mocks still block, end the run.
   - **Write each answer to the epic** per [Keep the epic in sync](#keep-the-epic-in-sync) before
     the next item.
   - **Stop settling** once every blocking item has an answer. Ask the user to check the new
     `Decided` items, then send the scope subagent back to re-read the epic and scope again — it may
     report fog again, which Settles again.
   - **The user may end the run at any item.** Report what was settled and what still blocks; no
     record, no build.
4. **Record.** On sign-off, ask the scope subagent for the build as one line in product terms and its
   product-observable `Done when` criteria, one pass/fail line each, and the `Decided` items the
   build delivers in full, checked or not, each verbatim, and what it leaves for later builds, one
   line each with why it waits, then create the build record per
   [`epic-authoring`](../../rules/epic-authoring.md#build-records) and read it back.
5. **Hand over** the signed-off scope, with its leaves-for-later lines, as `<proposal>`, the
   record as `<record>`, and the epic's URL as `<epic-url>`.

## Keep the epic in sync

With an `<epic>`, you own the epic from the first step through the last follow-up. Whenever a scope,
plan, build, sign-off, or feedback settles something, write it to the epic per
[`epic-authoring`](../../rules/epic-authoring.md) before the next step:

- **A decision** → an unchecked `Decided` item, even when the user stated it.
  - **`Decided` is append-only: a new item goes at the end of the list**, never between existing
    ones.
  - **Changing a decision deletes the old item and appends the new one** — never edit an item in
    place. When the old item is in this build's record's `Delivers`, swap it there too.
  - **Before the build's PR opens, check the record's `Delivers` against what the build actually
    delivers** and drop any item it no longer does in full.
  - **Before appending, read the whole list for items the new one conflicts with**, and delete each.
  - **A later item overrides an earlier one it conflicts with**, so a conflict missed on append is
    settled by order, not fog.
  - **Collapse the log on every write: items that state one decision merge into one appended
    item**, and the originals are deleted.
  - **A merged item stays checked only when every item it replaces was checked and it adds
    nothing**; a merge that changes meaning goes in unchecked.
- **Feedback on how a mock looks** → follow [`epic-authoring`](../../rules/epic-authoring.md#tabs).
- **A change to how the feature hangs together** → `Shape`.
- **A difference between the app and `Shape` found or closed** → `Current state`.
- **A product name or term** → `Naming`.
- **A limit every future idea has to fit** → `Principles`.
- **Work ruled past the epic's goal** → `Graveyard`.
- **A cleared patch of fog** → delete its `Fog` bullet.

Write without asking, then name each edit in one line in your next report.

## Then

Read [`plan-build/core.md`](../plan-build/core.md) and run it with `<proposal>`, `<record>`,
`<epic-url>`, and this invocation's where-flags, keeping the epic in sync through every step it runs.

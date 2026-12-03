---
name: build
description: Plan, build, and open a PR for a change that is already agreed — either settled in this conversation, or the next bite of a Notion epic, which this skill scopes first to one reviewable PR (≤600 lines with tests). Stops for sign-off after the scope (epic only), the plan, and the build. Trigger on `/build`, "build what we discussed", "build that", "next bite of <epic>", "what's next on <epic>". `/refactor` wins when the refactor itself still has to be found; `/architect` wins for an ideal-shape audit or greenfield design. User-invoked only.
disable-model-invocation: true
argument-hint: '[--epic <epic>] [--w [--m | --b <branch>]]'
arguments:
  - name: --epic
    description: The Epic Board epic, by name or URL, to scope the next build from. Without it, the change comes from this conversation.
  - name: --w
    description: Build on a new branch in a fresh worktree instead of on the current branch in the user's checkout.
  - name: --m
    description: Cut a new branch from `master` and build on it — in the user's checkout, or in a fresh worktree with `--w`.
  - name: --b
    description: Check out `<branch>` in the user's checkout and build on it; with `--w`, cut a new branch from it in a fresh worktree.
lastUpdated: 2026-12-03T00:00:00Z
---

## Args

- **`--epic <epic>`**: scope the next build from this epic. Resolve a name against the Epic Board
  (→ [`task-board-schema`](../../rules/task-board-schema.md)); more than one match stops and asks.
- **No `--epic`**: the change this conversation discussed and the user agreed to. Nothing settled in
  the conversation is an error, not a guess.
- **`--w` / `--m` / `--b <branch>`**: where the build happens → [`plan-build`](../plan-build/core.md#where).

## From the conversation

Write the agreed change up as `<proposal>` in the conversation's own terms, then go to
[Then](#then) with no `<record>`.

## From an epic

1. **Close merged builds.** For each of the epic's build records in `Review`, find its PR with
   `gh pr list --state merged --search "TARO-<ID> in:title"`; a merged one gets `Status` `Done` and
   `Finished Date` set to its merge date, read back per
   [`task-board-schema`](../../rules/task-board-schema.md).
2. **Scope.** Dispatch one subagent with `scope.md` verbatim, filling only `<epic-url>` and `<base>`
   — the build's base branch, resolved per [`plan-build`](../plan-build/core.md#where) — and never
   mention a later step to it. Present its summary unedited and stop for sign-off. Send any question
   about the scope to that same subagent.
3. **Record.** On sign-off, ask the scope subagent for the build as one line in product terms and its
   product-observable `Done when` criteria, one pass/fail line each, then create the build record per
   [`epic-authoring`](../../rules/epic-authoring.md#build-records) and read it back.
4. **Hand over** the signed-off scope as `<proposal>` and the record as `<record>`.

## Then

Read [`plan-build/core.md`](../plan-build/core.md) and run it with `<proposal>`, `<record>`, and this
invocation's where-flags.

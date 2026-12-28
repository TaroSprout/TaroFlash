# Plan, build, review

The shared tail of every build skill. A head skill (`/refactor`, `/build`) reads this file once it
holds a signed-off `<proposal>`, then runs the three steps below. This folder holds no `SKILL.md` on
purpose — nothing invokes it except a head.

## What the head hands over

- **`<proposal>`**: the signed-off change, in the conversation's own terms.
- **`<record>`** (optional): the build record's `TARO-<ID>` and Notion URL, when the head created
  one (→ [`epic-authoring`](../../rules/epic-authoring.md#build-records)).
- **`<epic-url>`** (optional): the epic the change is one build of, when the head scoped it from one.
- **Where**: the head's `--w` / `--m` / `--b` flags, resolved per [Where](#where).

Pass each brief file in this folder to its subagent verbatim, filling only its placeholders. Add no
framing of your own, and never mention a later step to a subagent.

## Where

- **Default**: build in the user's checkout on its current branch. Cut no new branch.
- **`--w`**: cut a new branch off the base and build in a new worktree. Never touch the user's
  checkout.
- **Base** (`--w`): the branch checked out in the user's checkout when the head was invoked. **`--m`**
  uses `master` instead; **`--b <branch>`** uses `<branch>`. At most one.
- **`--m` without `--w`**: cut a new branch off `master` in the user's checkout and build on it.
- **`--b <branch>` without `--w`**: `git checkout <branch>` in the user's checkout and build on it.
  Cut no new branch.
- **Checkout blocked**: if the user's uncommitted edits block a checkout, stop and report — never
  stash, discard, or force them.

## Step 1 — Plan

Dispatch one subagent with [`plan.md`](./plan.md), filling `<proposal>` and `<plan-path>` with a new
file path outside the repo. With an `<epic-url>`, dispatch [`plan-epic.md`](./plan-epic.md) instead,
filling that too. Read its summary and the plan file, then present your own summary of the plan per
[`response-authoring`](../../rules/response-authoring.md), naming each choice its `What's to come`
section makes for a later build.

Then list every new or changed user-facing string the plan needs and ask for each one's wording per
[`CLAUDE.md`](../../../CLAUDE.md). Stop for sign-off on the plan and the copy together.

## Step 2 — Build

Set up where the build happens per [Where](#where). Orchestrate the build across subagents from the
plan file, handing each the signed-off copy, then validate the finished build. Commit per
[`commit-authoring`](../../rules/commit-authoring.md).

Run `node scripts/guards/run.ts` and fix any failure per [`guards`](../../rules/guards.md). Report
the build and stop for sign-off — nothing leaves the machine before it. Fix any feedback on the same
branch, re-run the guards, report again, and stop again.

## Step 3 — Review

On sign-off of the build:

- **Open the PR**: follow [`prepare-pr`](../prepare-pr/SKILL.md) on the build branch with
  `--no-watch`; when a `<record>` exists, add `--ticket <ID> --ticket-url <URL>` and
  `--acceptance <path>` pointing at a file of the record's `Done when` lines. When `<proposal>`
  names work it leaves for later builds, add `--out-of-scope <path>` pointing at a file of those
  lines, one per line with why each waits.
- **Move the record**: set the `<record>`'s `Status` to `Review` and read it back
  (→ [`task-board-schema`](../../rules/task-board-schema.md)).
- **Report** the PR link, then stop.

## Follow-ups

After the build report, the user may reply with `--dev`. After the PR report, the user may reply
with either flag, in any order.

- **`--merge`** (`--w` only): run `git status --short` in the worktree; anything uncommitted stops
  the move and gets reported. Remove the worktree, then `git checkout <branch>` in the user's
  checkout. If the checkout's uncommitted edits block the checkout, stop and report — never stash,
  discard, or force them.
- **`--merge`** (user's checkout): when the build cut a new branch, `git checkout` the base and
  `git merge` that branch into it; a conflict stops the merge and gets reported. Never push the base.
- **`--merge`** (user's checkout, no new branch cut): a no-op — report that the changes are already on
  the base.
- **`--dev`**: start `vp dev` from wherever the branch is checked out at that moment. In a worktree,
  run `vp install` there first and invoke that worktree's own `./node_modules/.bin/vp`.

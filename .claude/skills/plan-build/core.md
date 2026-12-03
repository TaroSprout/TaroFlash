# Plan, build, review

The shared tail of every build skill. A head skill (`/refactor`, `/build`) reads this file once it
holds a signed-off `<proposal>`, then runs the three steps below. This folder holds no `SKILL.md` on
purpose — nothing invokes it except a head.

## What the head hands over

- **`<proposal>`**: the signed-off change, in the conversation's own terms.
- **`<record>`** (optional): the build record's `TARO-<ID>` and Notion URL, when the head created
  one (→ [`epic-authoring`](../../rules/epic-authoring.md#build-records)).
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
file path outside the repo. Present its summary unedited.

Then list every new or changed user-facing string the plan needs and ask for each one's wording per
[`CLAUDE.md`](../../../CLAUDE.md). Stop for sign-off on the plan and the copy together.

## Step 2 — Build

Set up where the build happens per [Where](#where). Orchestrate the build across subagents from the
plan file, handing each the signed-off copy, then validate the finished build. Commit per
[`commit-authoring`](../../rules/commit-authoring.md). Report and continue to Step 3 without stopping.

## Step 3 — Review

- **Gate**: run `node scripts/guards/run.ts` and fix any failure per
  [`guards`](../../rules/guards.md) before anything leaves the machine.
- **Open the PR**: follow [`prepare-pr`](../prepare-pr/SKILL.md) on the build branch with
  `--no-watch`; when a `<record>` exists, add `--ticket <ID> --ticket-url <URL>` and
  `--acceptance <path>` pointing at a file of the record's `Done when` lines.
- **Move the record**: set the `<record>`'s `Status` to `Review` and read it back
  (→ [`task-board-schema`](../../rules/task-board-schema.md)).
- **Wait for Greptile**: poll `gh api --paginate repos/{owner}/{repo}/pulls/<n>/reviews` in a background
  until-loop, every 60s for up to 20 min, until a review by `greptile-apps[bot]` lands; on timeout,
  report and stop.
- **Read every comment** from that review: the review body plus each inline comment from
  `gh api --paginate repos/{owner}/{repo}/pulls/<n>/comments` whose author is `greptile-apps[bot]`.
- **Triage each comment** as **fix** (a real defect or a clear improvement in this PR's scope),
  **push back** (wrong, or out of scope — say why in one line), or **ask** (a taste or scope call
  that's the user's).
- **Present the triage table** and stop for sign-off before changing code or replying.
- **On sign-off**: build the fixes as new commits — never a force-push — run `pnpm type-check` and
  `node scripts/guards/run.ts` and fix any failure, then push and reply to each comment on GitHub, prefixed `🤖 Claude:` per
  [`git-workflow`](../../rules/git-workflow.md).
- **Report** the PR link and one line per comment's outcome, then stop.

## Follow-ups

After the report, the user may reply with either flag, in any order.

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

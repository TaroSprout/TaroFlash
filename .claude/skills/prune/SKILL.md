---
name: prune
description: Fully autonomous local git cleanup. Removes every worktree no running job is using, deletes every local branch whose work already reached `master` (merged, squash-merged, or re-implemented differently), commits any uncommitted work, and brings every surviving branch up to date with `master`. Never deletes the checked-out branch, and leaves running jobs alone. Never asks a question. Ends with a bare two-list report. Trigger on `/prune`, "prune my branches", "clean up stale branches", "clear my worktrees". User-invoked only.
disable-model-invocation: true
allowed-tools: Read, Bash, Glob, Grep, mcp__ccd_session_mgmt__list_sessions
argument-hint: '[--m | --f | --mf]'
arguments:
  - name: --m
    description: Commit any uncommitted work on the current branch, then check out `master` before anything else runs. `master` becomes the one protected branch.
  - name: --f
    description: Skip the merged/re-implemented checks and delete every local branch except the checked-out one and running jobs'.
  - name: --mf
    description: Both `--m` and `--f`.
lastUpdated: 2026-12-31T00:00:00Z
---

## Args

- **`--m`**: the first step after the snapshot. Commits any uncommitted work on the current branch (Step 2), then runs `git checkout master`. From then on `master` is the protected branch, and the branch you were on goes through the same checks as every other branch.
- **`--f`**: replaces Step 5's checks with "delete". Every local branch except the protected and [live](#live-work) ones is deleted, whatever its state. Worktrees are still committed before they are removed (Step 3), so the report's SHAs keep everything recoverable.
- **`--mf`**: `--m` and `--f` together. Leaves one local branch, an up-to-date `master`, plus any live ones.

## Fully autonomous

- **Never ask.** No `AskUserQuestion`, no "should I…". Every judgement below has a default; apply it and move on.
- **Never push, never touch a remote branch.** Network calls are limited to `git fetch` and read-only `gh` queries.
- **The protected branch is never deleted.** It is the checked-out branch of the main checkout (`master` under `--m`).
- **`master` is never deleted**, with or without `--f`. Every check in Step 5 would pass for it trivially, and Step 7 merges from it.
- **Every deleted branch's tip SHA goes in the report**, so `git branch <name> <sha>` brings it back.

## Live work

Live work is never committed to, removed, deleted, or updated by any step below, under any flag. Only
the user naming it in the invocation lifts that. A linked worktree and its branch are live when any
of these holds; the main checkout never is:

- `.claude/skills/job/job.sh list` still shows the worktree after Step 1b. A finished job not yet
  recorded closes itself when the next job starts.
- `git worktree list --porcelain` shows it `locked`, unless the lock names a `pid` that is no longer
  running.
- `list_sessions` shows an unarchived session whose `cwd` is inside it.

A branch is live too when it has an open PR (`gh pr list --state open --json headRefName`), or when a
live branch is stacked on it. When a check can't run, treat what it covers as live.

## Step 1: snapshot

```sh
git rev-parse --show-toplevel
git branch --show-current
git fetch origin --prune
git worktree list --porcelain
.claude/skills/job/job.sh list
gh pr list --state open --limit 100 --json headRefName
git for-each-ref --format='%(refname:short) %(objectname:short) %(upstream:short)' refs/heads
```

If the session itself runs inside a linked worktree, that worktree's branch is the protected one and that worktree is not removed.

## Step 1b: close finished jobs

For each worktree in `job.sh list` that has a PR, every one ending in `/recorded`, and that no
session is working in, run `.claude/skills/job/job.sh close <worktree>` from the main checkout. It
stops the job's dev server before removing its worktree and branches. When it refuses, the job stays
live. Read each branch's tip SHA before closing, for the report.

## Step 2: commit uncommitted work

For every tree that isn't live with changes (`git -C <tree> status --porcelain` non-empty), starting with the main checkout:

```sh
git -C <tree> status --porcelain -z --untracked-files=all
git -C <tree> add -- <each path listed>
git -C <tree> commit --no-verify -m "chore(wip): save uncommitted work before prune"
```

Stage the paths `status` listed, by name, never `add -A`. This is the one place the skill overrides the "leave the user's uncommitted edits alone" rule in [`commit-authoring`](../../rules/commit-authoring.md): saving them is the whole point.

`--no-verify` because a WIP snapshot must land even when hooks would reject it. A tree on a detached HEAD first gets a branch: `git -C <tree> switch -c prune/detached-<short-sha>`.

## Step 3: remove every worktree

For each linked worktree (all entries in `git worktree list` except the main checkout, a protected session worktree, and live ones):

```sh
git worktree unlock <path> 2>/dev/null
git worktree remove <path>
```

Step 2 already committed it, so `remove` needs no `--force`. Never pass `--force`. If it still refuses, keep the worktree and its branch, and mark the branch `left (worktree has unsaved files)`. Finish with `git worktree prune`.

## Step 3b: `--m` only

`git checkout master` in the main checkout. Step 3 has already freed `master` from any worktree that held it. If a kept worktree still holds `master`, skip the switch, keep the original protected branch, and mark `master` `left (checked out in a worktree)`.

## Step 4: update `master`

- Checked out: `git pull --ff-only origin master`.
- Not checked out: `git fetch origin master:master`.

If the fast-forward fails because local `master` has diverged, leave it and mark it `left (master diverged)`.

## Step 5: classify each branch

Skip the protected branch, live branches, and `master`. Under `--f`, mark every remaining branch `delete` and go to Step 6.

Otherwise, run the checks in order and stop at the first one that settles it:

1. **Merged.** `git merge-base --is-ancestor <branch> master` means delete.
2. **PR merged.** `gh pr list --state merged --head <branch> --json number,headRefOid` returns a PR whose `headRefOid` is the branch's current tip (or a descendant of it: `git merge-base --is-ancestor <tip> <headRefOid>`), meaning delete. This catches squash and rebase merges. A tip with commits past the merged PR's head, including a Step 2 WIP commit, falls through to checks 3–5, run only over `<headRefOid>..<branch>`.
3. **Patches upstream.** `git cherry master <branch>`. If every line starts with `-`, every commit is already on `master`, meaning delete.
4. **Empty.** `git diff master...<branch>` is empty, meaning delete.
5. **Re-implemented.** Read the branch's own change, `git diff $(git merge-base master <branch>) <branch>` together with its commit subjects. Then read what `master` did to the same files since the fork point: `git log --oneline <merge-base>..master -- <files>` and the diffs of the relevant commits. Delete when `master` already delivers the same intent, even when the code differs (different names, structure, or approach). Keep when the branch still adds behaviour `master` lacks. A branch that only partly landed is kept.

When the evidence for 5 is ambiguous, keep. A wrongly kept branch costs one more `/prune`; a wrongly deleted one costs work.

## Step 6: delete

```sh
git branch -D <branch>
```

`-D`, because squash-merged and re-implemented branches are never "merged" in git's sense. Record `<branch> <sha>` for the report.

## Step 7: update every kept branch

For each kept branch other than `master` and live ones:

1. If it has an upstream that is ahead, fast-forward it first (skip silently if not a fast-forward). Step 1's `git fetch` already updated the remote refs.
   - The protected branch, checked out: `git merge --ff-only @{u}`.
   - Any other branch: `git fetch origin <branch>:<branch>`.
2. Merge `master` into it. Never rebase, since a kept branch may already be pushed.
   - The protected branch, checked out: `git merge --no-edit master`.
   - Any other branch: in a temporary worktree, so the main checkout never moves:
     ```sh
     tmp=$(mktemp -d)
     git worktree add "$tmp" <branch>
     git -C "$tmp" merge --no-edit master
     git worktree remove "$tmp"
     ```
3. On a conflict, run `git merge --abort` in the tree that merged, leave the branch at its old tip, and mark it `left (conflict)`. Always remove the temporary worktree, even after a failure.

## Step 8: report

Print exactly this and nothing else. No heading, no summary, no explanation. An empty list prints `- none`.

```
deleted
- <branch> <sha>
left
- <branch>
- <branch> (conflict)
- <branch> (live)
```

## Step 3 — Build

Cut a new branch off `--base`, in a new worktree unless `--here`. Orchestrate the build across subagents, then validate the finished build. Report and stop.

## Follow-ups

After the report, the user may reply with either flag, in any order.

- **`--merge`** (ignored with `--here`): run `git status --short` in the worktree; anything uncommitted stops the move and gets reported. Remove the worktree, then `git checkout <branch>` in the user's checkout. If the checkout's uncommitted edits block the checkout, stop and report — never stash, discard, or force them.
- **`--dev`**: start `vp dev` from wherever the branch is checked out at that moment. In a worktree, run `vp install` there first and invoke that worktree's own `./node_modules/.bin/vp`.

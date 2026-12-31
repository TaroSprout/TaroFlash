# Branch & PR workflow

**Owns the branch and the PR — not the commit**, which belongs to
[`commit-authoring`](./commit-authoring.md). Always in context; a branch has no file path to trigger
on.

1. **Only cut a new branch off `master`, or when I ask for one — except item 9 and a
   [job](../skills/job/core.md)'s own branch.** Already on a feature branch?
   **Stay on it** — and if the scope widens past its name, rename in place (`git branch -m <old> <new>`)
   rather than branching again. Small unrelated prior commits riding along is fine; a proliferation
   of branches is not.
2. **Check staleness.** At session start, verify the current branch isn't already merged (e.g.
   `gh pr view --json state,mergedAt` or `git log master..HEAD`). If merged, branch fresh off `master`.
3. **Don't open PRs automatically.** Open or push a PR only when explicitly asked. Committing locally
   is fine; surfacing ad-hoc work as a PR is the user's call. Exempt: a flow whose own invocation
   _is_ the ask — `prepare-pr` (see its own skill), the PR that
   [`plan-build`](../skills/plan-build/core.md) opens for `/refactor` and `/build` before it shows me
   the build, and the
   `.claude/**` change flow in item 9.
4. **Check the PR isn't already merged before pushing follow-ups.** `gh pr view <num> --json state,mergedAt`
   first — pushing to a merged branch strands the commit where it will never reach `master`.
5. **Force-push only your own feature branch**, and only with `--force-with-lease`. Never `master`.
   **Once I've left a review comment on the PR, stop force-pushing to it** — it wipes the review
   history and I can no longer diff just the new changes. Land review fixes as new commits instead;
   squashing (see [`commit-authoring`](./commit-authoring.md)) waits until after the PR merges, or
   until I ask for it.
6. **Prefix PR comments with `🤖 Claude:`.** Comments post under my account, so without it I can't
   tell your replies from my own.
7. **Shared git state — the one working tree, the shared stash stack, a worktree in progress — is
   never yours to discard or overwrite blind.** Verify or preserve it before any destructive or
   relocating op, and a run that fails or is interrupted still checks and cleans up what it made.
   Four instances:
   - **Stash:** never bare `git stash` / `git stash pop` — the stack is shared across every worktree
     and session, so a pop can take another session's entry. Stash with
     `git stash push -u -m "<tag>"`; restore by SHA (`git stash apply <sha>`, never `pop`); drop your
     own entry (`git stash drop <sha>`) once done, before your run ends — it doesn't become inert
     just because the worktree that made it is gone.
   - **A disposable target doesn't make the working tree disposable.** Rebuilding a throwaway or
     re-derivable branch (`reset --hard`, `checkout --`, `clean -f`, `restore`) still runs against
     the one working tree — stash anything uncommitted (`git stash push -u -m "<tag>"`) first,
     regardless of how disposable the branch itself is. A `PreToolUse` hook blocks these commands
     outright while the tree is dirty.
   - **Check a worktree before you remove it** — yours or one you're merely tidying up.
     `git status --short` inside it first; anything uncommitted stops the removal and gets reported,
     never forced away with `--force`. This holds even for a
     worktree your own run created — a step that removes it is an obligation of how the run ends,
     not a line that only runs once every earlier step succeeded; a run that fails or is interrupted
     still checks and removes what it made before it stops.
   - **Verify which tree a write lands in.** Before the first edit or
     commit in a worktree you just created, check the creating command's own exit status
     directly — never through a `tail`/`head`/`grep` pipe, which swallows a failed
     `git worktree add` and lets a later command run against whatever tree the shell was already
     in — then confirm with `pwd` or `git rev-parse --show-toplevel` that you landed in the new
     worktree, not back in the main checkout. Reading a file in the shared checkout to decide what to
     change is fine; writing to it is not, before the worktree exists or after — a stray write there
     is reverted by you before you finish, reported, never left uncommitted for someone else to find.
8. **A subagent that will write inside a worktree other than the dispatcher's own needs
   `isolation: worktree` on its `Agent` call.** Without it, the
   subagent inherits the dispatcher's own worktree sandbox and is hard-blocked from writing to any
   other worktree — including one it creates itself with `git worktree add`, or one handed to it by
   path in its prompt.
9. A `.claude/**` or `CLAUDE.md` change **stays out of the current branch by default.**
   - A background subagent with `isolation: worktree` makes it on a fresh branch off `master`.
   - The subagent opens the PR through `prepare-pr`.
   - It addresses review comments on that PR.
   - It removes its worktree and local branch once the PR merges.
   - Use judgment: a rule that only makes sense with the current branch's code ships on that branch.

## Branch names

- **A branch is `<type>-<slug>`, joined by a dash, never a slash** — `<type>` is a
  [`commit-authoring`](./commit-authoring.md) type, and `<slug>` is 3–6 lowercase kebab-case words.
  - Bad: `fix/deck-due-count`
  - Good: `fix-deck-due-count`
- **A slash only prefixes a group that holds several live branches at once** — `REL/<epic>` for an
  epic's release branch, `<epic>/<slug>` for a build branch cut off it.
- **A bot-created branch (`dependabot/…`) keeps the name its bot gave it.**

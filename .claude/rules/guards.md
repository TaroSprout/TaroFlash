---
lastUpdated: 2026-11-22T00:00:00Z
paths:
  - 'scripts/guards/**'
  - 'scripts/lint-rules/**'
---

# Guards

**Owns what you do when a guard (`node scripts/guards/run.ts`) or a custom lint rule fails, and how
each one explains itself.** Reaches you from [`CLAUDE.md`](../../CLAUDE.md)'s lint-rule golden rule,
and on touching `scripts/guards/` or `scripts/lint-rules/`.

## On a failure

- **Diagnose before touching code: name what the flagged code is doing that the rule exists to
  prevent** — the failure block's `why` and `fix` lines are the starting point, not the answer.
  - Bad: `sfc-max-lines, 6 over → fold two props into one.`
  - Good: `sfc-max-lines, 6 over → the file does three jobs (page routing and state, the sidebar tab
list, the page outlet); the tab list is self-contained.`
- **Lay out the refactors ranked by architectural quality, best design first and cheapest last, and
  recommend one.**
- **Stop and ask the user before building any of them.**
- **Ask about the refactor, never whether to loosen the rule.**
- **Auto-fix's standing authorisation for CI failures does not cover a guard or custom lint failure**
  — it is a design decision, so Auto-fix stops and asks like any other run.
- **Count-gaming is moving code out of the rule's reach, and banned** — shaving lines, merging props
  or params to cut lines, joining statements, or moving a type or helper into another file only to
  escape the count.
- **An extraction passes only when the extracted piece is a responsibility you would split out with
  no cap in force** — a subcomponent, a composable, a module with its own name and job.

## Authoring a guard or rule

- **Every `GuardCheck` declares `why` (the design it protects, one sentence) and `fix` (the refactor
  direction, naming the count-gaming moves to avoid where a count is involved).**
- **A custom lint rule's report message says what is wrong, why, and which refactor fixes it, in at
  most two sentences.**

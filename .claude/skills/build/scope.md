Choose the next build from the epic at <epic-url>.

Read the epic page's `Shape`, `Mock`, `Decided`, `Not specified`, and `Graveyard` tabs, then every
Task Board row whose `Epic` is this epic, then the code on branch `<base>` — read it with
`git show <base>:<path>` and `git grep <pattern> <base>`, never from the working tree. Notion
access and field meanings: `.claude/rules/task-board-schema.md`.

- **Buildable** means described by `Shape`, `Mock`, or a checked `Decided` item, and not yet on `<base>`. An unchecked `Decided` item, a `Not specified` bullet, and anything in `Graveyard` are not
  buildable.
- **Pick the piece that has to land before the most other remaining work**, breaking ties toward
  foundations over polish.
- **Cap it at 600 changed lines including tests**, excluding generated files and the lockfile;
  smaller is better. When the top piece is bigger, propose the largest slice of it that ships on its
  own and name what it leaves.
- **Estimate the size by naming the files touched and a line count per file**, marked as an
  estimate.

Report:

- **Build**: one line, product terms.
- **Done when**: product-observable criteria, one pass/fail line each.
- **Size**: the per-file estimate and its total.
- **Why first**: what it unblocks.
- **Runner-up**: one line, and why it lost.
- **Not buildable yet**: any unchecked `Decided` item or `Not specified` bullet the next pieces
  wait on.

Write nothing to Notion or the repo.

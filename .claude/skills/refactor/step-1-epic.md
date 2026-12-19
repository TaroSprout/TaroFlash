Find the single highest-value refactor in what the epic at <epic-url> has already built.

Read the epic page's `Shape`, `Decided`, `Not specified`, and `Graveyard` tabs, then every Task
Board row whose `Epic` is this epic, then the code on branch `<base>` — read it with
`git show <base>:<path>` and `git grep <pattern> <base>`, never from the working tree. Notion
access and field meanings: `.claude/rules/task-board-schema.md`.

- **The built part** is what `Shape` describes, minus everything still planned.
- **Planned** means every `Decided` item, checked or unchecked, every `Not specified` question, and
  the work of every one of the epic's build records in `In Progress` or `Review`.
- **The feature filter is `<feature>`.** When it names a feature, the scope is where that feature
  overlaps the built part; when it is `none`, the scope is the whole built part.
- **Answer the brief in `.claude/skills/refactor/step-1.md`** with this scope as the feature's full
  bounds.
- **End the proposal with its `Done when` criteria**, product-observable, one pass/fail line each.
- **Name each `Shape` edit the refactor makes**, one line each, as the new `Shape` text and the
  text it replaces; a refactor that leaves `Shape` accurate names none.

Summarize the refactor you chose. Write nothing to Notion or the repo.

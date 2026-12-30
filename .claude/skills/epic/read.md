# Read an epic

Notion access and field meanings: `.claude/rules/task-board-schema.md`.

- **Read every tab of the epic's page, then every Task Board row whose `Epic` is this epic.**
- **Read the `Owns` tab of every neighbour** its own `Owns` tab links.
- **Read every tab and every Task Board row of a neighbour that owns a part the work touches.**
- **When your brief names a base branch, read the code on it** with `git show <base>:<path>` and
  `git grep <pattern> <base>`, never from the working tree.

## Ownership

- **A part belongs to the epic whose `Owns` tab names it**, even when another epic's `Shape`, `Mock`,
  or `Decided` describes it.
- **An epic with no `Owns` tab owns everything its `Shape` describes.**
- **Work on an epic never builds or changes a neighbour's part.** Placing it, calling it, and
  updating those calls is using it, not changing it.
- **A part no epic owns, or two do, is a question for the user** — name it, never assign it.

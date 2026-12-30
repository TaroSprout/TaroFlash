# Epic, shared by its skills

What `/build`, `/refactor`, and `/jam` do the same way once they hold an `<epic>`. This folder holds
no `SKILL.md` on purpose — nothing invokes it except those three.

- **[`read.md`](./read.md)** is what to read of an epic and its neighbours, and who owns a part. The
  brief of every subagent working on an epic points there too.

## Resolve the epic

Resolve a name against the Epic Board (→ [`task-board-schema`](../../rules/task-board-schema.md)). No
match, or more than one, stops and asks.

## Close merged builds

For each of the epic's build records in `Review`, find its PR with
`gh pr list --state merged --search "TARO-<ID> in:title"`. For a merged one:

- **First retire the `Decided` items its record delivers and apply its `Reshapes` to `Shape`**, per
  [`epic-authoring`](../../rules/epic-authoring.md#tabs), and read the epic back.
- **Only then set `Status` `Done` and `Finished Date` to its merge date**, read back per
  [`task-board-schema`](../../rules/task-board-schema.md), so a failed retire is retried on the next
  run.
- **Name each retired item and `Shape` edit** in one line in your next report.

## Keep the epic in sync

Whenever a scope, plan, build, sign-off, feedback, or message settles something, write it per
[`epic-authoring`](../../rules/epic-authoring.md) before the next step or reply:

- **Write to the epic that owns the subject** (→ [Ownership](./read.md#ownership)), even when the
  skill was invoked on another.
- **A subject no epic owns, or two do** → ask the user which epic owns it, then add it to that epic's
  `Owns` before writing the rest.
- **A decision** → an unchecked `Decided` item, even when the user stated it.
  - **`Decided` is append-only: a new item goes at the end of the list**, never between existing
    ones.
  - **Changing a decision deletes the old item and appends the new one** — never edit an item in
    place. When the old item is in this build's record's `Delivers`, swap it there too.
  - **Before the build's PR opens, check the record's `Delivers` against what the build actually
    delivers** and drop any item it no longer does in full.
  - **Before appending, read the whole list for items the new one conflicts with**, and delete each.
  - **A later item overrides an earlier one it conflicts with**, so a conflict missed on append is
    settled by order, not fog.
  - **Collapse the log on every write: items that state one decision merge into one appended
    item**, and the originals are deleted.
  - **A merged item stays checked only when every item it replaces was checked and it adds
    nothing**; a merge that changes meaning goes in unchecked.
- **Feedback on how a mock looks** → follow [`epic-authoring`](../../rules/epic-authoring.md#tabs).
- **A change to how the feature hangs together** → `Shape`.
- **A difference between the app and `Shape` found or closed** → `Current state`.
- **A product name or term** → `Naming`.
- **A limit every future idea has to fit** → `Principles`.
- **Work ruled past the epic's goal** → `Graveyard`.
- **A change to who owns a part** → `Owns`, in both epics.
- **A cleared patch of fog** → delete its `Fog` bullet.

Write without asking, then name each edit in one line in your next report.

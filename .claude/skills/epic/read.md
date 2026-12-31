# Read an epic

Notion access and field meanings: `.claude/rules/task-board-schema.md`.

- **Read every tab of the epic's page, then every Task Board row whose `Epic` is this epic.**
- **Read every toggle in full** — what one holds is as much part of the epic as the rest.
- **What `Decided`'s `Done` toggle holds is a record of what was built, never a live decision** — every
  rule about `Decided` items skips it unless it names `Done`, and `Shape` says how things are now.
- **An item's checkbox says whether it is checked, not its place in `Decided`** — the user may have
  changed it since the last write.
- **`Decided` runs oldest to newest: the items in its `Checked` toggle, then the ones outside it.**
- **When two `Decided` items conflict, the later one wins.**
- **Read the `Owns` tab of every neighbour** its own `Owns` tab links.
- **Read every tab and every Task Board row of a neighbour that owns a part the work touches.**
- **When your brief names a base, read the code on it** per `.claude/skills/job/base.md`.

## Ownership

- **A part belongs to the epic whose `Owns` tab names it**, even when another epic's `Shape`, `Mock`,
  or `Decided` describes it.
- **An epic with no `Owns` tab owns everything its `Shape` describes.**
- **Work on an epic never builds or changes a neighbour's part.** Placing it, calling it, and
  updating those calls is using it, not changing it.
- **A part no epic owns, or two do, is a question for the user** — name it, never assign it.

## Fog

- **Fog is anything in the epic nobody has settled**:
  - an unchecked `Decided` item;
  - a missing mock, or one that isn't `Ready for dev`;
  - a bullet in the `Fog` tab;
  - a place where `Shape` and the code on the base disagree;
  - two epic items that contradict each other, except two `Decided` items;
  - a part the work needs that no epic owns, or two do.
- **Fog that sits under no heading of the `Fog` tab counts as `Talk` only when a conversation can settle
  it.**
- **A patch is the related fog that one idea would settle**, small enough for one conversation.
- **Fog about a neighbour's part belongs to the epic that owns it**, never to a patch of this one.

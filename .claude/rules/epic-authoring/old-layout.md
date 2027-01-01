---
lastUpdated: 2027-01-01T00:00:00Z
# Board vocabulary is dead weight in a code session — scoped so it loads only for board work.
paths:
  - '.claude/rules/task-board-schema.md'
---

# Old epic layout

**Owns how an epic that hasn't moved to the five tabs is laid out, read, and written.** Read by name
for any epic with a `Decided` tab and no `Sign-off` tab. Every rule in
[`epic-authoring`](../epic-authoring.md) and every skill holds for it too, except where this file says
otherwise.

## Which pages

- **Go by the page, never by the job**: one job can write a new epic and an old neighbour, each in the
  layout it has.
- **Never move an old epic to the new layout unless the user asks for that epic to move.**
- **Never add `Next`, `Sign-off`, or `About` to one.**

## What the new names mean here

| New name                                                                 | In an old epic                                                         |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| `About`'s headings                                                       | The tab of the same name                                               |
| An unchecked `Sign-off` item                                             | An unchecked `Decided` item outside `Done`                             |
| A checked `Sign-off` item, or a rule in `Not built`                      | A checked `Decided` item outside `Done`, or unbuilt content in `Shape` |
| `Built`                                                                  | What `Shape` describes, minus every rule in the two rows above         |
| A `Today:` bullet                                                        | A `Current state` bullet                                               |
| A section's `Mock` toggle                                                | The `Mock` tab, its values grouped by surface under `### Values`       |
| `Replaces:`, `Always read.`, and `(built)` on anything but a list's step | Nothing; never write them                                              |
| `Next`                                                                   | Nothing; never propose an entry                                        |

## Tabs

- **The tabs are `Overview`, `Owns`, `Shape`, `Current state`, `Naming`, `Principles`, `Mock`, `Decided`,
  `Fog`, `Graveyard`, in this order**, each left out while empty except `Shape`, `Mock`, `Decided`, `Fog`,
  and `Graveyard`.
- **An epic with no neighbours leaves `Owns` out.**
- **`Shape`**: how the whole feature hangs together, as bullets under headings.
  - **A section with anything unbuilt has the plain form**: its heading, then its bullets.
  - **A wholly built section has the built form**: a heading of ✅ and its name, a one-line description,
    then a collapsed toggle labelled `more` holding every other detail.
- **`Current state`**: where the feature is built, and where the app still differs from `Shape`.
  - **When a build closes a difference, its bullet is deleted.**
- **`Decided`**: one to-do per decision, worded like a `Sign-off` item.
  - **Unchecked items sit directly in the tab**, then checked ones in a collapsed toggle labelled
    `Checked`, then built ones, checked or not, in a second labelled `Done`, leaving out an empty toggle.
  - **A checked item no single build could finish moves out** — to `Shape`, `Current state`, `Naming`, or
    `Principles`, or to a repo rule when it holds beyond the epic.
  - **Only a delivered item goes to `Done`**, never one replaced, merged, or moved out of `Decided`.

## Reading

- **Read the whole epic**, even when told to read for one build.
- **`Done` is a record of what was built, never a live decision** — `Shape` says how things are now.
- **An item's checkbox says whether it is checked, not its place in `Decided`.**
- **`Decided` runs oldest to newest: the items in its `Checked` toggle, then the ones outside it.**
- **When two `Decided` items conflict, the later one wins.**

## Scoping

- **With no piece asked for, scope the first buildable piece no other job touches**, in the order `scope.md`
  would propose, and propose nothing for `Next`.

## Writing

- **In place of moving checked items to `Shape`, sort `Decided` before any other edit**:
  - **Delete the older of any two items that conflict**, before moving anything.
  - **Move each checked item to the end of `Checked`**, and each unchecked item inside it to the end of
    the unchecked list, its text and checkbox unchanged.
  - **Leave every item in `Done` where it is.**
- **A decision goes at the end of the unchecked list**, after deleting each item outside `Done` that it
  conflicts with.
  - **When a deleted item is in the current build record's `Delivers`, swap the new one in there too.**
  - **Merge only items that state the same rule**, and keep the result checked only when every one was
    checked and it adds nothing.
- **How the feature hangs together, a piece's home included, goes straight to `Shape`.**
  - **An edit that adds something unbuilt to a built section** puts it back in the plain form.
- **A difference between the app and `Shape`, found or closed, goes to `Current state`.**
- **A record's `Delivers` lists `Decided` items, and its `Reshapes` lists `Shape` edits.**
- **When a build merges**:
  - **Move each item its record delivers to the end of `Done`**, its text and checkbox unchanged, after
    folding it into `Shape` when `Shape` doesn't state it. A list moves only once every step is built.
  - **Apply each `Reshapes` line to `Shape` directly.**
  - **Put each `Shape` section that is now wholly built in the built form.**

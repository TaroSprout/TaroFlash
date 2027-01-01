# Read an epic

Notion access and field meanings: `.claude/rules/task-board-schema.md`.

- **An epic with a `Decided` tab has the old layout**: read
  `.claude/rules/epic-authoring/old-layout.md` before it, for a neighbour too.
- **When your brief names a base, read the code on it** per `.claude/skills/job/base.md`.

## The whole epic

Read this much unless your brief says to read for one build:

- **Read every tab of the epic's page, then every Task Board row whose `Epic` is this epic.**
- **Read every toggle in full** — what one holds is as much part of the epic as the rest.
- **Read the `Owns` of every neighbour** its own `Owns` links.
- **Read every tab and every Task Board row of a neighbour that owns a part the work touches.**

## For one build

- **To pick the piece, read `Next`, its designs included, `About`, `Sign-off`, every Task Board row
  whose `Epic` is this epic**, and, for each piece you weigh, its `Fog` and its links in the `Mock` tab.
- **Then read every `Shape` section marked `Always read.`, and each section the piece belongs to**, every
  toggle included. `Next` names them; for a piece it doesn't hold, go by every section's heading and
  description.
- **Then read each mock and each group of values in the `Mock` tab that names one of those sections, or
  `Every section`.**
- **Read the `Fog` about the objects the piece touches, and the `Owns` of every neighbour.**
- **Read what each neighbour says about those same objects, and its Task Board rows when it owns one.**
- **Reading less never narrows a search**: [Rules and gaps](#rules-and-gaps) still covers every tab.

## What counts

- **A checked `Sign-off` item is approved even before it moves**: read it as already in its `Shape`
  section, with the rule it replaces gone.
- **A design in `Next` is the intended way to its outcome, never a rule**: follow it unless the code calls
  for something else.
- **An unchecked `Sign-off` item is only proposed**, and the rule it replaces holds until the user checks
  it.
- **`(built)` at the end of an item or a step means the app already does it**, in place of any rule it
  replaces.
- **`Sign-off` runs oldest to newest, and when two items conflict, the later one wins.**

## Ownership

- **A part belongs to the epic whose `Owns` names it**, even when another epic's `Shape` or `Sign-off`
  describes it.
- **An epic with no `Owns` owns everything its `Shape` describes.**
- **Work on an epic never builds or changes a neighbour's part.** Placing it, calling it, and
  updating those calls is using it, not changing it.
- **A part no epic owns, or two do, is a question for the user** — name it, never assign it.

## Rules and gaps

When your brief or skill asks for the rules and gaps of a piece of work, list every object the work
touches, then search every tab and toggle of this epic and of each neighbour for all of them, whatever
each place calls them:

- **A rule** is anything the epic states about how one of those objects looks, moves, or behaves. Give
  each with the line that states it, a list with all its steps in order, and say when that line is an
  unchecked `Sign-off` item or would be replaced by one.
- **Cover every object**, naming each one the epic has no rule for.
- **A gap** is behaviour the user would notice that the work needs, and that neither the epic nor a
  `Ready for dev` mock states.
- **A gap is a question only when its answer changes what this work builds and what the app does today
  doesn't settle it.** Give each with a recommended answer.
- **Every other gap is a default you pick.** Say which ones would surprise the user.
- **A gap a later build will settle is never a question**: its default is what the app does today.
- **Look for gaps above all where two things on screen meet or there isn't enough room**: what gives
  way, how, and in what order the responses apply.
  - Bad: `Things on the table clear the pouch.` reported as a rule with no gap.
  - Good: the same rule, with the gap `It doesn't say whether they move down, shrink, or both.`

## The current chapter

When your brief asks what the current chapter needs:

- **Read the chapter under `Now` on the Chapters page**, and skip the rest of this when there is none.
- **Work out what it still needs from the epics themselves**: start from the epics whose scope it
  touches, read their `Next` and `Fog`, and follow each `Waits on` into the epic that holds it.
- **It is a pull, never a gate**: never block, refuse, or question work the user asked for because of
  it.

## Fog

- **Fog is anything in the epic nobody has settled**:
  - an unchecked `Sign-off` item;
  - a missing mock, or one that isn't `Ready for dev`;
  - a bullet in the `Fog` tab;
  - a place where a `Built` rule and the code on the base disagree, unless a `(built)` item replaces it;
  - two epic items that contradict each other, except two `Sign-off` items, or one and the rule it
    replaces;
  - a part the work needs that no epic owns, or two do.
- **Fog that sits under no heading of the `Fog` tab counts as `Talk` only when a conversation can settle
  it.**
- **A topic is the related fog that one idea would settle**, small enough for one conversation.
- **Fog about a neighbour's part belongs to the epic that owns it**, never to a topic of this one.

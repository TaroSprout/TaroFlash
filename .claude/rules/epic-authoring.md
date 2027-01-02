---
lastUpdated: 2027-01-01T00:00:00Z
# Board vocabulary is dead weight in a code session — scoped so it loads only for board work.
paths:
  - '.claude/rules/task-board-schema.md'
---

# Epic authoring

**Owns what an epic page, a build record, and the Chapters page look like, and how each is written.**
Read by name for any epic or board work; the board's fields and Notion mechanics live in
[`task-board-schema`](./task-board-schema.md). Shared principles: [`authoring`](./authoring.md).

## Epics

- **An epic is the running description of one feature — the only plan it has.**
- **Work is never cut into tickets ahead of time:** `Next` names concepts and holds the agreed way to
  each, and every build is scoped when it starts (`/build <epic>`).
- **Write an epic's sections into its Notion page body as tabs of one tab view**, always all six, in
  this order:

```markdown
<one-line scope>

<tabs>
<tab>
Next
</tab>
<tab>
Sign-off
</tab>
<tab>
Shape
</tab>
<tab>
Mock
</tab>
<tab>
Fog
</tab>
<tab>
About
</tab>
</tabs>
```

- **Any create or update of an epic's body appends below the template's default content, never
  replacing it,** then reads the page back to confirm the template's content survived.
- **Edit a body with targeted `update_content` operations, never `replace_content`.**
- **Use bullets, never numbered lists,** for anything ordered.
- **Only `Sign-off` is a checklist, and `Next` is one toggle per entry;** every other tab is plain bullets.

## The life of a rule

A rule is anything settled about what the player gets — how the feature looks, moves, or behaves — or a
structural limit every later build has to respect, such as which system owns a piece.

- **Structure is a rule only when a later, unrelated build could break something by not knowing it.**
  Any other structure is the way to a concept, and belongs in that concept's design in `Next`.
  - Bad: `The stall reads its stock from a dated list.` in `Shape`, when only the stall's own builds need it.
  - Good: that line in the entry's design, and `Only the shop changes what a stall holds.` in `Shape`.
- **Every rule enters through `Sign-off`, unchecked**, even one the user stated or approved in chat.
- **A rule is approved from the moment the user checks it**, and the next write to the epic moves it to
  `Not built` in its `Shape` section, in place of whatever it replaces.
- **A rule moves to `Built` in the same section when the build that finishes it merges.**
- **A change to an approved rule is a new `Sign-off` item naming the rule it replaces**, which stays in
  `Shape` until the user checks the item.
- **Each rule is written once**, apart from the text a `Replaces:` or `Today:` bullet quotes.
- **A question, a design, `About` content, a mock's link, and a `Ready for dev` mock's values aren't
  rules**: each goes straight to its place, with no check.
- **What a build leaves for later isn't a rule**: it stays in `Not built` or `Next`, and never enters
  `Sign-off`.

## Tabs

- **`Next`**: about three concepts to build next, in order, one collapsed toggle each. Its title is the
  concept's bold name and nothing else; inside are its `Shape` sections, then what its next build waits on
  or the record building toward it, then its design.

  ```text
  <toggle>
  **The sticker shop runs by itself**

  Sections: Sticker shop, Sticker sheets

  In progress: TARO-12

  - Idea: stock is worked out from the date, so nothing has to run overnight.
  - Owns: the shop owns the stock. The stall only draws it.
  - Steps left, in order:
    - The shop gives each date its stock.
    - The stall draws that stock.
    - The stall hears when a session starts and ends.
  </toggle>
  <toggle>
  **Boxes can be decorated**

  Sections: Boxes

  Waits on: its mock

  - To fit in the design: peeling a sticker back off.
  </toggle>
  ```

  - **An entry is a concept: a part of the feature that takes several builds, named in a few words**, never
    a single rule or a single build's outcome.
    - Bad: `The stall restocks overnight`
    - Good: `The sticker shop runs by itself`
  - **A design is the intended way to the whole concept**: the main idea, which part owns what, and the rough
    steps left, in order.
  - **Every entry gets a design before its first build, whatever its size**, unless the user says to just
    build it.
  - **An entry can sit in `Next` without a design until then**, and a missing one never makes it unready.
  - **The user approves a design in conversation, never in `Sign-off`**, where only a rule that comes out of
    it goes.
  - **A build may depart from a design**, which then changes to match.
  - **An entry holds no criteria, estimate, or ticket, its steps included, and never restates a rule.**
  - **An entry is ready when its next build waits on nothing and no record is building toward it.**
  - **The user owns the order and what is in it**: propose an addition, a move, or a regrouping, and make
    one only once the user agrees.
  - **Four edits need no asking**: updating what an entry waits on or the record building toward
    it, updating a design the user agreed to, removing an entry once its whole concept is
    built, never one with a step or line left, and adding a step or a line to an entry for an
    [unscheduled rule](../skills/epic/core.md#unscheduled-rules).
  - **With no entries, it holds one line saying what would fill it.**

- **`Sign-off`**: one to-do per rule waiting on the user's check, its text the rule alone — no question,
  options, or rationale.
  - **A new item goes at the end.**
  - **Only the user checks an item.**
  - **It holds only to-dos**, never a toggle of checked or finished ones.
  - **An item is one sentence of at most 20 words.**
  - **An item that needs a second sentence or a second rule is split into separate items**, unless the
    rules depend on each other.
    - Bad: `A sticker sheet can be bought once, and once bought it stays in the shop as owned.`
    - Good: `A sticker sheet can be bought once.` and `A bought sheet stays in the shop as owned.`
  - **Rules that depend on each other, above all ones that apply in an order, are one list under one
    to-do**, its steps in order, and are never split, there or in `Shape`.

    ```text
    - [ ] When the stall doesn't fit, these apply in order:
      - The sheets move closer together, down to 8px apart.
      - If they still don't fit, the last sheets go to a second shelf. The first shelf never shrinks.
    ```

  - **A step keeps every condition it depends on**, whatever its length.
  - **Adding, changing, or moving a step replaces the whole list.**
  - **An item that replaces approved rules quotes each in a nested bullet**, a list by its first line:
    `Replaces: <its text>`.
  - **Dropping a rule that isn't built, with nothing in its place, is the item `Drop this rule.`** over
    its `Replaces:` bullet; dropping a built one is an item saying what the app does instead.
  - **An item whose build merged before its check ends in `(built)`**, and moves straight to `Built` once
    checked.
  - **An item states only what a `Ready for dev` mock can't show** — a rule, a behaviour, scope,
    or a structural limit.
    - Bad: `The shop's handbill is black ink on paper.`
    - Good: `Stickers are sold only as whole sheets.`
  - **A limit no build delivers goes to `Principles` instead, and a rule that holds beyond the epic goes
    to a repo rule.**
    - Bad: `The dealer never says "I"` waits in `Sign-off`, where no build ever delivers it.
    - Good: it goes to [`dealer-voice`](./dealer-voice.md).

- **`Shape`**: one section per part of the feature, the only place an approved rule lives.
  - **A section is a heading, a one-line description, its `Not built` bullets in view, then its `Built`
    ones in a collapsed toggle**, leaving out whichever of the two is empty:

    ```text
    ### Sticker shop

    A stall that sells sticker sheets for fortune.

    **Not built**

    - The stall closes while a session is open.
      - Today: it stays open.

    <toggle>
    Built

    - A bought sheet stays in the shop as owned.
    </toggle>
    ```

  - **A rule counts as built once the app's own code does all of it**, even on a screen that only dev
    builds show.
  - **It doesn't count while sample data or a dev page fakes it, nothing uses its code yet, or only the
    old app that a rebuild replaces does it.**
  - **Where the app does something other than an approved rule says, the rule sits in `Not built`**, with
    what the app does in a nested `Today:` bullet.
  - **A list only partly built stays whole in `Not built`**, each built step ending in `(built)`, a mark
    it drops once the whole list is built.
  - **A section's heading starts with ✅ when it has `Built` rules and nothing in `Not built`**; other
    places name it without the ✅.
  - **A section whose rules bind nearly every build starts its description with `Always read.`**

- **`Mock`**: every mock link, then every pixel size, ink, and duration under `### Values` — no
  other tab or page repeats one.
  - **Each mock is one bullet in view**: its link, named by what it draws, then every `Shape` section it
    draws: `[Peeling a sheet](<Figma link>) — Sticker sheets, Moving things`.
  - **Values are grouped by surface, one collapsed toggle each**, labelled with the surface, then every
    `Shape` section that uses one of its values: `The stall — Sticker shop, Sticker sheets`.
  - **A value several surfaces use goes in a group of its own.**
  - **A mock or group that belongs to the whole feature names `Every section`** in place of a list.
  - **Never write a mock's status on the epic** — Figma holds it
    (→ [Ready for dev](./mock-authoring.md#ready-for-dev)).
  - **List a marked mock's unready pieces under `Fog`'s `Mock` heading**, never in this tab.
  - **Add a mock's values only once it's `Ready for dev`.**

- **`Fog`**: one question-shaped bullet per open question in scope, saying why it's still open where
  you know.
  - **Group the bullets under `###` headings by what would clear them**, in this order, leaving out an
    empty one:
    - **`Talk`**: a conversation can settle it now.
    - **`Mock`**: something has to be drawn, or a piece of a mock finished.
    - **`Play`**: the user has to try a named thing in the app.
    - **`Numbers`**: it asks for an amount that the balance model or real study data has to give.
    - **`Later`**: another `Fog` question has to clear first, or the user has put it off.
  - **Every bullet outside `Talk` names exactly what it waits on.**
    - Bad: `Is the sticker shop worth stopping for? Needs more of the app.`
    - Good: `Is the sticker shop worth stopping for? Waits on playing a few rounds with the shop open.`
  - **A question the user put off says so instead**, with what would bring it back when that is known.
  - **A question that waits on several things goes under the last heading that fits**, naming them all.
  - **A `Play` question stays under `Play` once the thing to try is built** — only the user trying it
    clears it.
  - **Once everything a `Play` question waits on is built, its bullet says `Ready to try:` and what to
    try**, in place of what it waits on.
  - **Only results from the model or the data clear a `Numbers` question**, never a merged build.
  - **A question the user put off stays under `Later` until the user brings it back.**
  - **The `Mock` heading also lists each piece of a `Ready for dev` mock that isn't ready**, as the mock,
    then the piece: `Table: the shop card`.
  - **A settled question's bullet is deleted** once it lands in `Sign-off`, `About`, a design, or a
    scoped build.
  - **A question about how something already being mocked should look stays out** — the mock answers
    it, and an unready piece's bullet names only the piece.
- **`About`**: these `##` headings in this order, leaving out an empty one:
  - **`Overview`**: why the feature exists, and the whole of it in a few lines.
  - **`Owns`**: one bullet per part only this epic builds and changes, then a `### Neighbours` heading
    with one bare page mention per epic it shares a boundary with.
    - **A part is named in exactly one epic's `Owns`.**
    - **Never state what a neighbour owns** — its own `Owns` does.
    - **A neighbour link goes both ways**, added to both epics in the same edit.
    - **Everything else in the epic states only how it uses a neighbour's part**, never how the part
      looks, moves, or works.
      - Bad: The Dealer says how far the dealer's bubble slides, when Game Rebuild owns the bubble.
      - Good: The Dealer says when the dealer speaks and what they say.
  - **`Naming`**: one bullet per product name or term the epic settles.
  - **`Principles`**: one bullet per limit every future idea has to fit that no build delivers, stated
    here and nowhere else.
    - **A limit a build has to deliver is a rule**, so it enters through `Sign-off` and lives in `Shape`.
      - Bad: `Connections are only ever between cards in the same box.` in `Principles`, when a build has
        to make it true.
      - Good: that limit in `Shape`, and `There's no chat.` in `Principles`.
  - **`Graveyard`**: one line plus why per piece of work ruled past the epic's goal; it never returns.
    - **A rejected version of a mock stays out.**
- **Never resolve a taste decision on the user's behalf** — one about something being mocked is
  settled in the mock, and any other goes to `Sign-off` unchecked or `Fog`.

## New epics

- **Propose a new epic with a one-line scope before creating it.**
- **Create it from the Epic Board's default template** (`template_id` in
  [`task-board-schema`](./task-board-schema.md#data-sources)).
- **Set an icon explicitly on creation and read it back** — an epic without a confirmed icon is an
  incomplete create.

## Build records

- **A build record is a Task Board row created only when a job starts changing code**: by `/build` and
  `/refactor` when their plan is approved, by `/jam` at its first code change and for each extra PR it
  splits off — never cut by hand or ahead of the build.
- **Its fields at creation are `Epic`, `Kind`, `Touches`, and `Status` `In Progress`**; every other
  field but `PR` and `Finished Date` stays unset.
- **A job with no epic leaves `Epic` blank.**
- **Its title is the build in one line, in product terms** — the approved scope's or proposal's, or
  what the jam changes.
- **Its body is the `Done when` lines — approved, or for a jam, what the conversation agreed — as a
  bulleted list, then its `### Delivers` and `### Reshapes` headings,** leaving out an empty one, and
  nothing else.
- **`Delivers` lists each rule the build finishes, verbatim**, whether it is in `Not built` or still
  unchecked in `Sign-off`.
  - **For a list it finishes only part of, it gives the list's first line with just the steps it
    finishes.**
- **`Reshapes` lists each approved rule whose wording the build itself makes wrong**, as the new text and
  the text it replaces, such as a refactor that moves a piece to another system.
  - **A rule the user changed is never a `Reshapes` line**: it is a `Sign-off` item, in `Delivers`.
  - **The new text stays out of the epic until the build merges**, then enters `Sign-off` like any other
    rule.
- **Set `Status` to `Review` and `PR` to its URL when the build's PR opens.**
- **Set `Status` to `Done` when the build's PR merges.**
- **Set `Finished Date` to the build's PR merge date.**
- **Set `Status` to `Won't Do` when the build is abandoned or its PR closes unmerged.**

## Chapters

- **The Chapters page holds the current chapter under `## Now` and about two later ones under
  `## After that, roughly`.**
- **A chapter is one bullet: a bold name, then a line on what the user can do in the game once it's
  done.**
- **A chapter holds no dates, tickets, epics, or progress.**
- **Only the user decides a change to the page.**

## Spokes

- [`old-layout`](./epic-authoring/old-layout.md) — an epic with a `Decided` tab

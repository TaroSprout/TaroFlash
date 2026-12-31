---
lastUpdated: 2026-12-31T00:00:00Z
# Board vocabulary is dead weight in a code session — scoped so it loads only for board work.
paths:
  - '.claude/rules/task-board-schema.md'
---

# Epic authoring

**Owns what an epic page and a build record look like, and how each is written.** Read by name for
any epic or board work; the board's fields and Notion mechanics live in
[`task-board-schema`](./task-board-schema.md). Shared principles: [`authoring`](./authoring.md).

## Epics

- **An epic is the running description of one feature — the only plan it has.**
- **Work is never cut into tickets ahead of time;** each build is scoped from the epic when it
  starts (`/build <epic>`).
- **Write an epic's sections into its Notion page body as tabs of one tab view**, in this order:

```markdown
<one-line scope>

<tabs>
<tab>
Overview
</tab>
<tab>
Owns
</tab>
<tab>
Shape
</tab>
<tab>
Current state
</tab>
<tab>
Naming
</tab>
<tab>
Principles
</tab>
<tab>
Mock
</tab>
<tab>
Decided
</tab>
<tab>
Fog
</tab>
<tab>
Graveyard
</tab>
</tabs>
```

- **Any create or update of an epic's body appends below the template's default content, never
  replacing it,** then reads the page back to confirm the template's content survived.
- **Edit a body with targeted `update_content` operations, never `replace_content`.**
- **Use bullets, never numbered lists,** for anything ordered.
- **Only `Decided` is a checklist;** every other tab is plain bullets, except a built `Shape` section.

## Tabs

- **`Overview`**: why the feature exists, and the whole of it in a few lines.
- **`Owns`**: one bullet per part only this epic builds and changes, then a `### Neighbours` heading
  with one bare page mention per epic it shares a boundary with.
  - **A part is named in exactly one epic's `Owns`.**
  - **Never state what a neighbour owns** — its own `Owns` tab does.
  - **A neighbour link goes both ways**, added to both epics in the same edit.
  - **Every other tab states only how this epic uses a neighbour's part**, never how the part looks,
    moves, or works.
    - Bad: Session Game says how far the dealer's bubble slides, when Game Rebuild owns the bubble.
    - Good: Session Game says when the dealer speaks and what they say.
  - **An epic with no neighbours leaves the tab out.**
- **`Shape`**: how the whole feature hangs together, in product terms.
  - **Group `Shape` under headings, never in tabs of its own.**
  - **Collapsing a section drops nothing from it.**
  - **A partly built section keeps the plain form**: its heading, then its bullets.
  - **A built section that gains something unbuilt goes back to the plain form.**
  - **A section whose whole content is built takes the built form**: a heading of ✅ and the section's
    name, a one-line description, then a collapsed toggle labelled `more` holding every other detail.

    ```text
    ### ✅ Sticker shop

    A stall that sells sticker sheets for fortune.

    <toggle>
    more

    - The stall opens between sessions.
    - A bought sheet stays on the stall, marked as owned.
    </toggle>
    ```

  - **When a build merges, each `Reshapes` line its record holds is applied to `Shape`.**

- **`Current state`**: where the feature is built, and where the app still differs from `Shape`.
  - **When a build closes a difference, its bullet is deleted.**
- **`Naming`**: one bullet per product name or term the epic settles.
- **`Principles`**: one bullet per limit every future idea has to fit, stated here and nowhere else.
- **An epic with nothing for `Overview`, `Current state`, `Naming`, or `Principles` leaves that tab
  out.**
- **`Mock`**: the mock's link and files, then a `### Values` heading holding every pixel size, ink,
  and duration, grouped by surface — no other page restates a value.
  - **Never write a mock's status on the epic** — Figma holds it
    (→ [Ready for dev](./mock-authoring.md#ready-for-dev)).
  - **List a marked mock's unready pieces in `Fog`**, never here.
  - **Add a mock's values only once it's `Ready for dev`.**
- **`Decided`**: one to-do per decision, its text the decision alone — no question, options, or
  rationale.
  - **Unchecked items sit directly in the tab**, with every checked item below them in one collapsed
    toggle labelled `Checked`, written like `Shape`'s `more`.
  - **Built items sit in a second collapsed toggle labelled `Done`**, below `Checked` and written the
    same way, whether checked or not.
  - **Leave out a toggle that would be empty.**
  - **An item is one sentence of at most 20 words.**
  - **An item that needs a second sentence or a second rule is split into separate items.**
    - Bad: `A sticker sheet can be bought once, and once bought it stays in the shop as owned.`
    - Good: `A sticker sheet can be bought once.` and `A bought sheet stays in the shop as owned.`
  - **An item states only what a `Ready for dev` mock can't show** — a rule, a behaviour, scope,
    or how it's built.
    - Bad: `The shop's handbill is black ink on paper.`
    - Good: `Stickers are sold only as whole sheets.`
  - **A checked item is approved; an unchecked one is proposed and waits on the user.**
  - **Only the user checks an item.**
  - **A checked item no single build could finish moves out of `Decided`** — to `Shape`,
    `Current state`, `Naming`, or `Principles`, or to a repo rule when it holds beyond the epic.
    - Bad: `The dealer never says "I"` stays in `Decided`, where no build ever delivers it.
    - Good: it moves to [`dealer-voice`](./dealer-voice.md).
  - **Outside its `Done` toggle, `Decided` holds only what is not yet built.**
  - **When a build merges, each item its record delivers moves to the end of `Done`**, its text and
    checkbox unchanged — after folding it into `Shape` first, if `Shape` doesn't already state it.
  - **Only a delivered item goes to `Done`**, never one replaced, merged, or moved out of `Decided`.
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
  - **`Mock` also lists each piece of a `Ready for dev` mock that isn't ready**, as the mock, then the
    piece: `Table: the shop card`.
  - **A settled question's bullet is deleted** once it lands in `Shape`, as a `Decided` item, or in a
    scoped build.
  - **A question about how something already being mocked should look stays out** — the mock answers
    it, and an unready piece's bullet names only the piece.
- **`Graveyard`**: one line plus why per piece of work ruled past the epic's goal; it never returns.
  - **A rejected version of a mock stays out.**
- **Never resolve a taste decision on the user's behalf** — one about something being mocked is
  settled in the mock, and any other goes to `Decided` unchecked or `Fog`.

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
- **Its body is the `Done when` lines — approved, or for a jam, what the conversation agreed — as a bulleted list, then a `### Delivers`
  heading listing each `Decided` item the build delivers in full, checked or not, verbatim, then a
  `### Reshapes` heading listing each `Shape` edit the build makes, as the new text and the text it
  replaces,** and nothing else.
- **A build that delivers no whole `Decided` item has no `Delivers` heading;** one that leaves
  `Shape` accurate has no `Reshapes` heading.
- **Set `Status` to `Review` and `PR` to its URL when the build's PR opens.**
- **Set `Status` to `Done` when the build's PR merges.**
- **Set `Finished Date` to the build's PR merge date.**
- **Set `Status` to `Won't Do` when the build is abandoned or its PR closes unmerged.**

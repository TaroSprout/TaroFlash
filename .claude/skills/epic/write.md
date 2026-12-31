Write to the epic at <epic-url>, and to its build records, in Notion.

The current build record: <record>

Settled since the last write:

<settled>

Record work:

<record-work>

Before writing, read `.claude/rules/authoring.md`, `.claude/rules/epic-authoring.md`, and
`.claude/rules/task-board-schema.md`, then the epic per `.claude/skills/epic/read.md`. Read
`.claude/rules/mock-authoring.md` when a settled line is about a mock, and
`.claude/rules/dealer-voice.md` when one holds a dealer line. Do the settled lines first, in
order, then the record work. Where either is `none`, skip it.

## Never guess

- **Return a question instead of writing** for a line that is unclear, a subject no epic owns or two
  do, a taste decision nobody has made and the line doesn't mark as open, or a decision that belongs
  in a repo rule.
- **Write every clear line anyway.**

## Settled lines

- **Write to the epic that owns the subject** (`Ownership` in `read.md`), even when it isn't the epic
  above.
- **A line that names the owner of an unowned or doubly owned subject** → add the subject to that
  epic's `Owns` before writing the rest.
- **A decision** → an unchecked `Decided` item, even when the user stated it.
  - **`Decided` is append-only: a new item goes at the end of the list**, never between existing
    ones.
  - **Changing a decision deletes the old item and appends the new one** — never edit an item in
    place. When the old item is in the current build record's `Delivers`, swap it there too.
  - **Before appending, read the whole list for items the new one conflicts with**, and delete each.
  - **A later item overrides an earlier one it conflicts with**, so a conflict missed on append is
    settled by order, not fog.
  - **On every write, merge only items that state the same rule**, into one appended item that states
    it once, and delete the originals.
  - **Items that state different rules about one subject stay separate**, each sized per `Tabs` in
    `epic-authoring.md`.
  - **A merged item stays checked only when every item it replaces was checked and it adds
    nothing**; a merge that changes meaning goes in unchecked.
- **Feedback on how a mock looks** → follow `Tabs` in `epic-authoring.md`.
- **A new mock, or one newly marked `Ready for dev`** → `Mock`.
- **A change to how the feature hangs together** → `Shape`.
- **A line marked `Reshape`**, a `Shape` edit the current build makes → the current build record's
  `Reshapes`, never `Shape`; it reaches `Shape` when the build merges.
- **A difference between the app and `Shape` found or closed** → `Current state`.
- **A product name or term** → `Naming`.
- **A limit every future idea has to fit** → `Principles`.
- **Work ruled past the epic's goal** → `Graveyard`.
- **A change to who owns a part** → `Owns`, in both epics.
- **An in-scope question left open** → `Fog`.
- **A cleared patch of fog** → delete its `Fog` bullet.

## Record work

- **Close merged builds**: for each of the epic's build records in `Review`, find its PR with
  `gh pr list --state merged --search "TARO-<ID> in:title"`. For a merged one:
  - **First retire the `Decided` items its record delivers and apply its `Reshapes` to `Shape`**, per
    `Tabs` in `epic-authoring.md`, and read the epic back.
  - **Only then set `Status` `Done` and `Finished Date` to its merge date**, so a failed retire is
    retried on the next run.
- **Create a record**: per `Build records` in `epic-authoring.md`, from the lines given.
- **Check Delivers**: compare the current record's `Delivers` with what the build actually delivers.
  - **Drop any item it no longer does in full.**
  - **Add each `Decided` item it delivers in full that `Delivers` lacks**, checked or not, verbatim.
- **Set Status**: on the current record.

## Report

Read back every write per `task-board-schema.md`, and write nothing to the repo. Then report:

- **Each edit in one line**, naming its epic or record, each retired item and `Shape` edit included.
- **The `TARO-<ID>` and URL** of a record you created.
- **Each write that didn't land.**
- **Each question for the user**, with the line it came from.

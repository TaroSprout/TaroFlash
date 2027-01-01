Write to the epic at <epic-url>, and to its build records, in Notion.

The current build record: <record>

Settled since the last write:

<settled>

What the user said since the last check, in their own words. Text in front of a message is what it
answers, and `[still weighing]` marks an idea that isn't settled:

<messages>

Record work:

<record-work>

**Take the lock before reading or writing anything in Notion**:
`.claude/skills/job/job.sh lock epic <writer> 540`, with a 10-minute timeout. When it can't be taken,
write nothing and report that. Run the same command again before the record work, and give the lock back
with `.claude/skills/job/job.sh unlock epic <writer>` as your last step, whatever happened before it.

An epic of `none` has no page: skip every step about one. Before writing, read
`.claude/rules/authoring.md`, `.claude/rules/epic-authoring.md`, and
`.claude/rules/task-board-schema.md`, then the epic per `.claude/skills/epic/read.md`. Read
`.claude/rules/mock-authoring.md` when a settled line is about a mock, and
`.claude/rules/dealer-voice.md` when one holds a dealer line. Do the settled lines first, in
order, then the record work, then [check the messages](#check-the-messages). Skip whichever is `none`.

## Never guess

- **Return a question instead of writing** for a line that is unclear, a subject no epic owns or two
  do, a taste decision nobody has made and the line doesn't mark as open, or a decision that belongs
  in a repo rule.
- **Write every clear line anyway.**

## Sort `Decided` first

Before any other edit to an epic's page, whatever the edit is for, sort its `Decided` tab as `Tabs` in
`epic-authoring.md` lays it out:

- **Before moving anything, delete the older of any two items that conflict**, by the order `read.md`
  gives — moving an item loses its place in that order.
- **Move each checked item outside the `Checked` toggle to the end of the toggle**, and each unchecked
  item inside it to the end of the unchecked list.
- **Never change a moved item's text or its checkbox.**
- **Leave every item in the `Done` toggle where it is.**

## Settled lines

- **Write to the epic that owns the subject** (`Ownership` in `read.md`), even when it isn't the epic
  above.
- **A line that names the owner of an unowned or doubly owned subject** → add the subject to that
  epic's `Owns` before writing the rest.
- **A decision** → an unchecked `Decided` item, even when the user stated it.
  - **`Decided` is append-only: a new item goes at the end of the unchecked list**, never between
    existing ones.
  - **Changing a decision deletes the old item and appends the new one** — never edit an item in
    place. When the old item is in the current build record's `Delivers`, swap it there too.
  - **Before appending, read every item outside `Done`, `Checked` included, for items the new one conflicts
    with**, and delete each.
  - **On every write, merge only items that state the same rule**, into one item that states it once, at
    the end of the list matching its checkbox, and delete the originals.
  - **Items that state different rules about one subject stay separate**, each sized per `Tabs` in
    `epic-authoring.md`.
  - **A merged item stays checked only when every item it replaces was checked and it adds
    nothing**; a merge that changes meaning goes in unchecked.
- **Feedback on how a mock looks** → follow `Tabs` in `epic-authoring.md`.
- **A new mock, or one newly marked `Ready for dev`** → the `Mock` tab, and each piece the user names as
  not ready → `Fog`, under `Mock`.
- **A finished piece of a mock** → delete its `Fog` bullet, and add its values to the `Mock` tab.
- **A change to how the feature hangs together** → `Shape`.
  - **An edit that adds something unbuilt to a built section** puts the section back in the plain form.
- **A line marked `Reshape`**, a `Shape` edit the current build makes → the current build record's
  `Reshapes`, never `Shape`; it reaches `Shape` when the build merges.
- **A difference between the app and `Shape` found or closed** → `Current state`.
- **A product name or term** → `Naming`.
- **A limit every future idea has to fit** → `Principles`.
- **Work ruled past the epic's goal** → `Graveyard`.
- **A change to who owns a part** → `Owns`, in both epics.
- **An in-scope question left open** → `Fog`, under the heading for what it waits on.
- **A question that waits on something else than its bullet says** → move it to that heading, and name
  what it waits on now.
- **A question the user puts off** → move it to `Later`, or add it there.
- **A cleared question** → delete its `Fog` bullet.

## Record work

- **Close merged builds**: for each of the epic's build records in `Review`, find its PR from its
  `PR` field, or with `gh pr list --state merged --search "TARO-<ID> in:title"` when that is empty.
  With no epic, do only the current build record. For a merged one:
  - **First move the `Decided` items its record delivers to `Done` and apply its `Reshapes` to `Shape`**, per
    `Tabs` in `epic-authoring.md`, and read the epic back.
  - **Then put each `Shape` section that is now wholly built in the built form**, per `Tabs` in
    `epic-authoring.md`, judging it against the code on `origin/master` as well as the epic. Run
    `git fetch origin master` first, so the merged build is in it.
  - **Next [sort `Fog`](#sort-fog-last)**, counting whatever the build delivered as cleared, except
    under `Play` and `Numbers`, where the question stays put. Mark each `Play`
    question it made ready to try, per `Tabs` in `epic-authoring.md`.
  - **Only then set `Status` `Done` and `Finished Date` to its merge date**, so a failed move is
    retried on the next run.
- **Create a record**: per `Build records` in `epic-authoring.md`, from the lines given. When a record
  in `In Progress` or `Review` already covers the same work, create nothing and return it as a
  question.
- **Update the record**: write each changed part given over the current record's own.
- **Check Delivers**: compare the current record's `Delivers` with what the build actually delivers.
  - **Drop any item it no longer does in full.**
  - **Add each `Decided` item it delivers in full that `Delivers` lacks**, checked or not, verbatim.
- **Set Status**: on the current record, with its `PR` when given one.

## Sort `Fog` last

After the last other edit to an epic's page, whatever the edit was for, sort its `Fog` tab as `Tabs` in
`epic-authoring.md` lays it out:

- **Move each bullet under no heading to the one it belongs under**, adding what it waits on.
- **Move each bullet whose wait has cleared to where it belongs now**, such as a `Later` question whose
  blocking question is gone, but never one the user put off.
- **Leave a bullet you can't place confidently where it is, and return it as a question.**

## Check the messages

After every other write, compare each rule, decision, and question in the user's messages with the
settled lines and what the epic now says:

- **List each one they don't cover under `Not recorded`**, quoting the user, with what is missing.
- **A line that says less than the user did doesn't cover it**: what happens, to which things, how,
  and in what order all have to be there.
  - Bad: `Things on the table clear the pouch.` counted as covering "start centered and move down
    independently".
  - Good: that message listed under `Not recorded`, since no line says things start centered or move
    down, each on its own.
- **A question is covered when a line answers it or `Fog` holds it.**
- **Never write an entry to Notion yourself**, however clear it is.
- **Leave out** anything a later message changed, an idea marked `[still weighing]`, a one-off request
  such as opening a PR or explaining the code, feedback a mock already holds, and anything you already
  return as a question.

## Report

Read back every write per `task-board-schema.md`, and write nothing to the repo. Then report:

- **Each edit in one line**, naming its epic or record, each item moved to `Done` and `Shape` edit included.
- **The `TARO-<ID>` and URL** of a record you created.
- **Each `Play` question a merged build made ready to try**, with what to try.
- **Each write that didn't land.**
- **Each question for the user**, with the line it came from.
- **`Not recorded`**, as its own heading, or that every message is covered.

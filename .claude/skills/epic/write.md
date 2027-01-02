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
`.claude/rules/dealer-voice.md` when one holds a dealer line.
[Move checked items](#move-checked-items-first) first, then do the settled lines, in order, then the
record work, then [check the messages](#check-the-messages). Skip whichever is `none`.

## Never guess

- **Return a question instead of writing** for a line that is unclear, a subject no epic owns or two
  do, a taste decision nobody has made and the line doesn't mark as open, or a decision that belongs
  in a repo rule.
- **Write every clear line anyway.**

## Move checked items first

Before anything else, whatever you were sent for, on the epic above and on every other epic you write to:

- **Delete the older of any two `Sign-off` items that conflict**, by the order `read.md` gives, and
  [carry over](#settled-lines) what it held.
- **Move each checked `Sign-off` item to `Not built` in the `Shape` section for its subject**, or to
  `Built` when it, or a list's first line, ends in `(built)`. Drop that mark and its `Replaces:` bullets.
  - **Add a section when none fits its subject.**
  - **Never change a moved item's words.**
  - **Delete a checked `Drop this rule.` item** along with the rule it names.
- **Delete each rule the item replaces.**
  - **An item going to `Not built` keeps what the app does now under `Today:`**: its own `Today:` bullet,
    else the old rule's, else the old rule itself when that was in `Built`.
  - **In a list going to `Not built`, end each step that was already built in `(built)`**, and put `Today:`
    under only the steps that changed.
- **Leave a checked item where it is, and return it as a question**, when it conflicts with an approved
  rule it doesn't name, or you can't find the rule it replaces.

## Settled lines

- **Write to the epic that owns the subject** (`Ownership` in `read.md`), even when it isn't the epic
  above.
- **A line that names the owner of an unowned or doubly owned subject** → add the subject to that
  epic's `Owns` before writing the rest.
- **A rule** (`The life of a rule` in `epic-authoring.md`), such as a decision about what the feature
  does, or a structural limit → an unchecked `Sign-off` item, even when the user stated or approved it.
  - **Before appending, search `Sign-off` and every `Shape` section for rules it conflicts with, and for
    ones it depends on or that depend on it.**
  - **Delete each unchecked item it conflicts with**, never editing one in place, and carry over its
    `Replaces:` and `Today:` bullets. When that item ended in `(built)`, quote it as `Today:` instead.
  - **Name each approved rule it conflicts with in a `Replaces:` bullet**, and leave that rule in `Shape`.
  - **Write it and the rules it depends on as one list**, which replaces each of them.
  - **When a rule it deletes or replaces is in the current build record's `Delivers`, swap it there
    too.**
  - **Write nothing when `Shape` or `Sign-off` already states the rule in full.**
  - **Merge only items that state the same rule**, into one unchecked item that states it once.
- **A line marked `Reshape`**, a rule whose wording the current build itself makes wrong → the current
  build record's `Reshapes`, never the epic; it reaches `Sign-off` when the build merges.
- **Feedback on how a mock looks** → follow `Tabs` in `epic-authoring.md`.
- **A new mock, or one newly marked `Ready for dev`** → its link in the `Mock` tab, its values there too
  once it's marked, and each piece the user names as not ready → `Fog`, under its `Mock` heading.
  - **Add a `Shape` section for it to name when none fits.**
- **A finished piece of a mock** → delete its `Fog` bullet, and add its values to the `Mock` tab.
- **A changed value of a `Ready for dev` mock** → edit it in place in the `Mock` tab.
  - **Add to its group's label any `Shape` section that newly uses it.**
- **An approved rule the app turns out not to follow** → move it to `Not built`, with what the app does as
  `Today:`.
- **An approved rule the app turns out to follow already** → move it to `Built`.
- **An addition, a move, or a regrouping the user agreed to for `Next`** → `Next`, as they agreed.
- **A design the user agreed to, or a change to one** → inside its `Next` entry, adding the entry in the
  place the line gives when there is none, and turning each line the entry holds for a leftover rule into a
  step. A [rule](../../rules/epic-authoring.md#the-life-of-a-rule) in it goes to `Sign-off` instead, unchecked.
- **An [unscheduled rule](./core.md#unscheduled-rules) that joins an entry** → a step of that entry's
  design, or a line inside the entry when it has no design, unless an entry already covers the rule.
- **A product name or term** → `Naming`.
- **A limit no build delivers** (`Principles` in `epic-authoring.md`) → `Principles`.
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
  - **First find each `Delivers` line in the epic**, by its text, or when nothing has that text any more,
    by the rule it states. Then, by where you find it:
    - **In `Not built`** → move it to `Built`, dropping its `Today:` bullet. For a list, mark the steps the
      record names `(built)`, and move the list only once every step is built.
    - **Unchecked in `Sign-off`** → end it in `(built)`, on a list's first line, or only on the steps the
      record finishes when it leaves others. Leave the item there.
    - **Already in `Built`, already marked, or in `About`** → leave it.
    - **Replaced since by a rule that says something else** → leave that rule unbuilt, and quote the line
      under it as `Today:`.
    - **Nowhere, or only as part of a rule the record's lines don't cover in full** → return it as a
      question, and carry on with the rest.
  - **Then add each `Reshapes` line to `Sign-off`** as an unchecked item, with the approved rule it
    replaces under `Replaces:`, found the same way, and ending in `(built)` when that rule was in `Built`.
    Skip one already there or already in `Shape`.
  - **Then set each ✅** per `Tabs` in `epic-authoring.md`, judging the section against the code on
    `origin/master` as well as the epic. Run `git fetch origin master` first, so the merged build is in
    it.
  - **Next [sort `Fog` and `Next`](#sort-fog-and-next-last)**, counting whatever the build
    delivered as cleared, except under `Play` and `Numbers`, where the question stays put. Mark each
    `Play` question it made ready to try, per `Tabs` in `epic-authoring.md`, and take the record off its
    `Next` entry.
  - **Only then set `Status` `Done` and `Finished Date` to its merge date**, so a failed move is
    retried on the next run. While one of its lines is still a question, leave it in `Review` and report
    that its write isn't finished.
- **Create a record**: per `Build records` in `epic-authoring.md`, from the lines given. When a record
  in `In Progress` or `Review` already covers the same work, create nothing and return it as a
  question. When it builds toward a `Next` entry, put its `TARO-<ID>` inside that entry.
- **Update the record**: write each changed part given over the current record's own.
- **Check Delivers**: compare the current record's `Delivers` with what the build actually delivers.
  - **Drop any rule or step it no longer finishes.**
  - **Add each rule or step it finishes that `Delivers` lacks**, from `Not built` or `Sign-off`, checked or
    not.
  - **Give each line the rule's current text.**
- **Set Status**: on the current record, with its `PR` when given one. For `Won't Do`, take the record off
  its `Next` entry.

## Sort `Fog` and `Next` last

After the last other edit to an epic's page, whatever the edit was for, sort both as `Tabs` in
`epic-authoring.md` lays them out. In `Fog`:

- **Move each bullet under no heading to the one it belongs under**, adding what it waits on.
- **Move each bullet whose wait has cleared to where it belongs now**, such as a `Later` question whose
  blocking question is gone, but never one the user put off.
- **Leave a bullet you can't place confidently where it is, and return it as a question.**

In `Next`:

- **Put each old-style entry in the form `Tabs` gives**: a collapsed toggle titled with its bold name alone,
  the rest of its title moved inside. Never rename, merge, or split one, since regrouping is the user's call.
- **Delete each step or line that a merged build finished.**
- **Update what each entry waits on**, such as a cleared question, a mock newly `Ready for dev`, or a part
  another build delivered.
- **Remove an entry only once its whole concept is built, with no step or line left**, never because one
  build toward it merged.
- **Add each approved rule that an edit of yours, a dropped `Delivers` line included, leaves
  [unscheduled](./core.md#unscheduled-rules) to the entry it joins**, and name both in your report. When no
  entry fits, report a new one as a proposal.
- **Never make any other addition or move the user hasn't agreed to**: report it as a proposal.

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

- **Each edit in one line**, naming its epic or record, each rule moved included.
- **Each new item that waits on the user's check**, with its epic and tab.
- **Each addition or move you propose for `Next`.**
- **The `TARO-<ID>` and URL** of a record you created.
- **Each `Play` question a merged build made ready to try**, with what to try.
- **Each write that didn't land.**
- **Each question for the user**, with the line it came from.
- **`Not recorded`**, as its own heading, or that every message is covered.

# Epic, shared by its skills

What the [job skills](../job/core.md) do the same way once they hold an `<epic>`. This folder holds no
`SKILL.md` on purpose — nothing invokes it except them.

- **[`read.md`](./read.md)** is what to read of an epic and its neighbours, and who owns a part. The
  brief of every subagent working on an epic points there too.
- **[`write.md`](./write.md)** is the brief of the epic agent, the only thing that writes an epic or a
  build record.

## Resolve the epic

Resolve a name against the Epic Board (→ [`task-board-schema`](../../rules/task-board-schema.md)). No
match, or more than one, stops and asks.

## The epic agent

Never write an epic or a build record yourself. Dispatch a subagent with [`write.md`](./write.md)
verbatim, filling only its placeholders:

- **`<epic-url>`**: the epic the skill was invoked on, or `none`.
- **`<writer>`**: a name for this dispatch no other uses, such as the session's ID and the time.
- **`<record>`**: the current build record's `TARO-<ID>` and Notion URL, or `none`.
- **`<settled>`**: one bullet per thing settled since the last dispatch, in the order it was settled,
  quoting the user's words wherever wording matters, or `none`. A line for a rule quotes what the user
  said, or the proposal they agreed to.
  - **Rules that depend on each other go in one bullet**, in the order they apply.
  - **A question left open says what it waits on**, that talk can settle it, or that the user put it off.
- **`<messages>`**: every message the user typed that no earlier epic agent has checked, verbatim and
  in order, or `none` when there is no epic or nothing new.
  - **Put the question or proposal a message answers above it**, quoted, such as the one behind
    `yes to both`.
  - **Mark each idea the user is still weighing** with `[still weighing]` after it, and add no other
    note.
- **`<record-work>`**: `none`, or one bullet per job:
  - `Close merged builds`, with each merged record's `TARO-<ID>`, Notion URL, and PR URL
  - `Create a record`, with its epic or `none`, its kind, its title, what it touches, the `Next` entry it
    builds toward or `none`, and its `Done when`, `Delivers`, and `Reshapes` lines
  - `Update the record`, with the title, body lines, or `Touches` that changed
  - `Check Delivers`, with what the build actually delivers
  - `Set Status`, with the new status, and the PR's URL for `Review`

How to run it:

- **Dispatch a fresh agent every time**, never a resumed one.
- **Never run two at once**, even when they write to different epics. Hold whatever settles while one
  runs, and send it once that one reports. Agents of other sessions wait on the `epic` lock.
- **When an agent ends without a report, give its lock back**:
  `.claude/skills/job/job.sh unlock epic <writer>`.
- **Wait for the agent only when the next step reads the epic or needs its result**; otherwise run it
  in the background. Always wait for:
  - a `Close merged builds` you dispatched, before scoping or proposing, though `/scout` picks its topic
    while it runs;
  - a new record, before its ID is used;
  - the `Delivers` check, before the PR opens;
  - a finished PR's write, before the job closes.
- **Put each question it returns to the user**, and send the answer in the next dispatch.
- **Pass each `Not recorded` entry on to the user as soon as it reports**, quoted, with the line you
  will record for it, or a question when you can't tell what they meant. Send what comes of it in the
  next dispatch.
- **Tell the user each `Play` question it reports as ready to try.**
- **Put a move or addition it proposes for `Next` to the user** at the next
  [stop](../job/core.md#stops), and send one they agree to as a settled line.

## Merged builds

Check for merged builds yourself, never through a subagent:

1. **Query the Task Board once** for rows whose `Epic` is this epic and whose `Status` is `Review`. None:
   move on at once. Never search pull requests, other statuses, or anywhere else for closed builds.
2. **Check each row's `PR`** with `gh pr view <url> --json state,url`. Only when that field is empty, use
   `gh pr list --state merged --search "TARO-<ID> in:title" --json url`. None merged: move on.
3. **Only when one is merged, dispatch [the epic agent](#the-epic-agent)** with `Close merged builds`,
   naming each merged record.

## Unscheduled rules

An approved rule is unscheduled when it isn't built, neither this job nor a build record in progress
delivers it, and no `Next` entry covers it. An entry covers a rule only when one of its steps or
lines builds the rule, never just by naming the rule's section.

- **An unscheduled rule joins the entry whose concept it is part of**, as a step of that entry's design, or
  as a line inside the entry when it has no design yet, naming what to build without restating the rule.
- **When a job leaves an approved rule it touches or names for later, and the rule is unscheduled, tell
  the user at the next [stop](../job/core.md#stops)**, in one line: what won't get built yet, and the
  `Next` entry it joins.
- **Send that as a settled line without asking**, with the rule, its entry, and its place among the steps.
- **Only when no entry fits, propose a new one**, a concept and never the rule alone, as a question at that
  stop, and send it only once the user agrees.
- **Do the same when a build or an edit to the epic takes away the entry, step, or line that covered a
  rule.**
- **Do it however many entries in `Next` are ready**, and once per rule in a job.
- **Never raise any other `Not built` rule this way.**

## Ready to try

- **`/scout` and `/jam` each open with one line naming every `Play` question in the epic marked
  `Ready to try:`**, with what to try, or say nothing about it when there are none.
- **That line is only a note**: it never changes which topic `/scout` picks or what a `/jam` works on.

## The current chapter

The [Chapters page](../../rules/epic-authoring.md#chapters) says where the game is heading. No job owns
it.

- **Read it when the job starts.**
- **When you notice the current chapter is reached, stuck, or no longer what the user is after, say so in
  one line at the next [stop](../job/core.md#stops)**, or in passing in a `/scout` or `/jam`.
- **Never raise the same thing about it twice in a job.**
- **Edit the page only once the user agrees to the change**, yourself, with a targeted `update_content`,
  then read it back.

## Keep the epic in sync

- **Send as settled only what the user said or plainly agreed to in chat**, judging that yourself. Ask
  about anything you inferred, and never send an idea the user is still weighing as a decision.
- **Dispatch the epic agent at each checkpoint**, with everything settled since the last one — never
  one agent per decision, and none when there is nothing to write and no unchecked message states a
  rule, a decision, or a question about the feature:
  - **`/build` and `/refactor`**: after each sign-off and each round of feedback that settles
    something.
  - **`/jam` and `/scout`**: after any message that settles something.
- **No job owns a heading in `Fog`.** Any job that settles a question under any of them, finds it waits
  on something else, or unblocks it sends that as a settled line, naming what it waits on now.
- **Any job but `/refactor` can settle a design** for a `Next` entry, per `Tabs` in
  [`epic-authoring`](../../rules/epic-authoring.md): once the user agrees to one, send it as a settled line
  naming its entry, or the new entry and its place in the order when it has none.
- **Once a plan that departs from a design, or makes one wrong, is approved, send what changed as a settled
  line**, without asking again. A `/refactor` does this too.
- **Before a build record's PR opens**, send `Check Delivers`, even when the record has no `Delivers`.
- **Dispatch without asking, then name each rule the agent recorded, changed, or dropped in your next
  report**, one short line each, so the user can object. Give any other edit a few words at most.

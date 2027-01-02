# Job

What the **job skills** — `/build`, `/refactor`, `/jam`, and `/scout` — do the same way around their own
work: start, stay out of each other's way, open PRs, and clean up. One session is one job, except when
[a build comes up inside another](#a-build-inside-another-job). This folder holds no `SKILL.md` on
purpose — nothing invokes it except those four.

**Every git step below that `job.sh` covers goes through [`job.sh`](./job.sh)**, run by its absolute
path; run it bare for its commands. It refuses rather than forces: when it exits non-zero, report
what it printed, and never do by hand what it refused.

## Start

1. **[File the session](#file-the-session)**, and [name it](#name-the-session) after its epic as soon as
   the epic is resolved.
2. **Sweep**, below. It also fetches `origin` and brings local `master` up to date.
3. **[Check for overlap](#overlap).**
4. **Take `<base>`**: `origin/master`. When the work needs code that only an open PR holds, it is
   `origin/<that PR's branch>` instead, and the job's PR stacks on that branch. Say so in one line.
5. **Stay read-only**, on [`<base>`](./base.md), until [Claim](#claim).

## File the session

Put the session in the app sidebar's section for its job, whether or not it has an epic:

1. **`create_section`** with the job skill's name: `Build`, `Refactor`, `Jam`, or `Scout`. It returns
   the section that already has that name, when there is one.
2. **`move_sessions`** with that `section_id` and `session_ids: ["self"]`.

- **When those `mcp__ccd_sidebar__*` tools are missing or fail, carry on** without filing.
- **[A build inside another job](#a-build-inside-another-job) stays in that job's section.**
- **Never move another session, and never delete a section.**

## Name the session

Title the session with `set_session_title`: `<epic name>: <the work in 2–4 words>`, such as
`The Run: box row`.

- **The epic's name is its Notion title**, never its ID.
- **Until the work is known, the title is the epic's name alone.**
- **Add the work as soon as it is known**: on proposal approval, or at the start for `--chat` and
  `/jam`, or once the topic is picked for `/scout`.
- **With no epic, the title is the work alone.**
- **Put the job's kind in front only when [filing](#file-the-session) didn't work**, such as
  `build: The Run: box row`.

## Sweep

Finish what closed while the app was off:

1. Run `job.sh sync`, and pass on its line only when it left `master` alone.
2. Run `job.sh list`. A job is finished when it has a PR and every one is `MERGED` or `CLOSED`. Leave
   every other job alone.
3. For each finished job, look its `session` up with `list_sessions`. When it is `working` or
   `needs_input`, leave it; it closes itself. Otherwise [close](#close) it from here, archiving that
   session instead of this one.

## Overlap

Read the Task Board rows in `In Progress` or `Review` with their `Touches`, the title and section of
each other unarchived session (`list_sessions`), and `job.sh list`. A session's title and section are
the only sign of a job that hasn't claimed yet.

- **A session's job is its `group.name`**, or the kind in front of its title when it has no job's
  section.
- **A session's epic is the epic name in its title**, after any kind.
- **A session whose title has `scouted` in front of the work**, such as `The Run: scouted box row`, is a
  finished `/scout` and overlaps nothing.
- **Pick work that no other job touches.**
- **When the overlap can't be avoided, say so in one line** naming the other job, and carry on.

## Claim

A `/build` or `/refactor` claims when the user approves its plan, a `/jam` at its first code
change, and a `/scout` never:

1. **Check for overlap again.** New overlap goes to the user before anything is created.
2. **Create the build record** through [the epic agent](../epic/core.md#the-epic-agent), and wait for
   its ID.
3. **Create the worktree**: `job.sh start <branch> <base>`, the branch named per
   [`git-workflow`](../../rules/git-workflow.md#branch-names). When it fails, have the record set to
   `Won't Do` and stop.
4. **Move in**: `EnterWorktree` with the `path` it printed, confirm with
   `git rev-parse --show-toplevel`, then run `vp install`.
5. **Remember who owns it**: `job.sh set <worktree> record <TARO-ID and URL>`, and
   `job.sh set <worktree> session <id>` with the `sessionId` that `get_session` returns for `self`.

## A build inside another job

- **A build of an epic that comes up inside or at the end of another job starts at
  [`/build`'s `First`](../build/SKILL.md#first)** and runs its epic path from there, scope stop
  included. Read that file and follow it, with what the user asked for as `<piece>`.
- **Never start one from a plan brief you wrote by hand.**
- **Code a `/jam` conversation changes stays that jam's**, and a `/build --chat` the user types runs as
  its own file says.

## Helper agents

- **A helper may build in the job's worktree or in one of its own.** Give it its own when it runs
  beside another that could touch the same files.
- **A helper in its own worktree starts from the job's branch**: have it run
  `git merge --ff-only <job branch>` first, since a new worktree starts from `master`. It commits its
  work there.
- **Every helper's work comes back to the job's worktree as soon as it reports**: merge its branch
  in, then remove its worktree and branch, checked per
  [`git-workflow`](../../rules/git-workflow.md). The user follows the build from the job's worktree,
  so work left elsewhere is invisible to them.
- **Validate the build, and stop, only once every helper's work is back.**

## Database changes

Every worktree shares the one local database.

- **Take the slot before writing a migration**: `job.sh lock migrations <worktree>`. Its PR's merge
  gives it back.
- **When another job holds it, do everything that needs no migration first**, say what you are
  waiting for, then retry with `job.sh lock migrations <worktree> 540` in the background.
- **Once you hold it, merge `origin/master` in before `supabase migration up --local`**, so the
  migrations already applied are in your tree.
- **When the PR closes without merging, take its migrations back out before closing the job**: run
  the SQL that undoes them against the local database, mark each with
  `supabase migration repair --status reverted --local <version>`, then
  `job.sh unlock migrations <worktree>`. When one can't be undone, stop and report.
- **The local edge functions are the ones the user's own checkout serves.** When the job changes
  one, say at the build stop that the running link doesn't use it.

## Running link

- **`job.sh serve <worktree>`** prints the link, starting the server when it isn't up. Add the path of
  the screen that changed.
- **The server stays up until the job closes.** Run `serve` again before repeating the link, since the
  app closing can take the server with it.
- **Only email sign-in works on this link** — the auth redirect allows port 5173 alone.

## Open a PR

No sign-off for a `/build` or `/refactor` PR; a `/jam` opens one when the user asks.

1. **Follow [`prepare-pr`](../prepare-pr/SKILL.md)** from the worktree, with `--base` when the job is
   stacked, and with `--ticket <ID> --ticket-url <URL>` and `--acceptance <path>` pointing at a file
   of the record's `Done when` lines.
2. **`job.sh pr <worktree> <url>`.**
3. **Have the epic agent set the record's `Status` to `Review` and its `PR`.**
4. **Watch for the close**: `job.sh watch <worktree>` with `run_in_background`, one watch per job.
   Start it again when it ends without printing a PR, and after adding another PR.

**Never merge or close a PR, and never turn on auto-merge** — both are the user's.

After it opens:

- **CI failures, conflicts, and review comments** wake the job; handle them per
  [`prepare-pr`'s Step 10](../prepare-pr/SKILL.md), in the background, without a stop.
- **The user's feedback lands as new commits pushed to the same PR.** Run `prepare-pr`'s Step 6
  gate and `node scripts/guards/run.ts` before each push, and update the PR body when what the PR
  does has changed. When that changes what the record says, have the epic agent
  update it too.

## Close

When the watch prints a merged or closed PR:

1. **Write it to Notion.** Merged: dispatch the epic agent with `Close merged builds`, naming only
   this job's own record, with its PR, and search for nothing. Closed: have it set the record's `Status`
   to `Won't Do`. Once it reports the write landed, or was already there, run
   `job.sh recorded <worktree> <url>`.
2. **When the job has another open PR, start the watch again and stop here.**
3. **Leave the worktree**: `ExitWorktree` with `action: "keep"`.
4. **`job.sh close <worktree>`.** It stops the server, checks for uncommitted and unpushed work,
   updates local `master`, then removes the worktree and its branches. When it refuses, report why
   and stop: don't archive.
5. **Archive**: `archive_session` with `self`, unless the session has another job under way. Leave
   the app's own auto-archive off, since it would skip these steps.

When the user drops a job that has no PR, take its migrations back out and unlock the slot when it
holds it, exactly as [Database changes](#database-changes) says for a PR that closes unmerged. Then
have its record set to `Won't Do`, stop its server, and leave the worktree, naming its path.

## What the user says

- **When you restate or answer something the user said, name each part you change, leave out, or read
  as meaning something specific.**
  - Bad: `So everything on the table clears the pouch.`, after the user said things "start centered and
    move down independently".
  - Good: `So things start centered, and each moves down on its own, never pushing another.`, then
    `That last part is how I read "independently".`
- **Answer every question the user asks in your very next message.**
- **Never start or continue work an answer could change until the question is answered.**
- **When a subagent is already on that work, tell it to hold**, and to carry on once the question is
  answered.

## Stops

A stop is a message that waits on the user.

- **Give it space**: a short title line, then short bullets, with a blank line between parts.
- **A `/scout` conversation, or a `/build` one about a design, is exempt from this format**, and its end is
  the next stop wherever another rule waits for one.
- **A stop that proposes work has these parts, in this order**:
  1. **What changes**: a few bullets on what the user will see, or for a refactor, what it makes better.
  2. **Rules it follows**, only when proposing an epic's next build: the epic's rules that shape what the
     user will see, in plain words. Group related ones, and leave out any that couldn't surprise the
     user.
  3. **How it works**: the main system or design idea the work rests on, which part owns what, and what
     it replaces.
  4. **Questions**, the approval itself included, and each
     [gap that is a question](../epic/read.md#rules-and-gaps) as its own.
- **Explain any named system in plain words the first time a stop names it.**
  - Bad: `Boxes ride the track.`
  - Good: `The track is the game's own scrolling: it turns a drag into a position along a row.`
- **Number every question and give each a recommended answer**, so the user can reply `1 yes`.
- **Name exactly which thing you mean when a word has several meanings in the app**, `card` above all.
  - Bad: `on the card`
  - Good: `on a flashcard in an open box's grid`
- **Leave out blocked pieces, leftovers for later builds, line counts, and defaults**, unless one would
  change the user's answer.
- **Put three things in one line each above the questions, never as a question**: a default for a
  [gap](../epic/read.md#rules-and-gaps) that would surprise the user, the `Next` entry an
  [unscheduled rule](../epic/core.md#unscheduled-rules) joins, and the new wording of each rule in
  [`Reshapes`](../../rules/epic-authoring.md#build-records) the user hasn't seen.
- **Never paste a subagent's report or the plan.** Give detail when they ask for it.
- **Between stops, say nothing that needs no answer**, except to answer the user or pass on a
  [`Not recorded`](../epic/core.md#the-epic-agent) entry.
- **Repeat the running link and the PR link at every stop once they exist.**

A stop that proposes work:

```text
**Next build: scroll an open box up and down**

What changes
- Drag an open box's grid of flashcards up or down, and it glides to a stop.
- The row of boxes on the table feels the same as today.

Rules it follows
- The box stays where it is on the table while its flashcards move.
- A drag moves one thing: the grid or the row of boxes, never both.

How it works
- It rests on the track: the game's own scrolling, used in place of the browser's. It turns a drag
  into a position along a line, and everything on that line moves together.
- The track owns the position. The open box only says where each flashcard sits along it.
- Today the track only runs sideways. This adds up and down, and replaces the grid's fixed layout.

Questions
1. Build this? Recommended: yes.
2. The epic doesn't say where the grid opens. At the top every time, or where you left it?
   Recommended: the top.
3. The epic doesn't say what gives way when the box and the pouch don't both fit. Does the box move
   down first and shrink only if there's still no room, or shrink right away? Recommended: move down
   first.
```

A stop that shows the build:

```text
**Built: an open box scrolls up and down**

- Try it: http://localhost:5180/game.html
- PR: https://github.com/…/pull/1112 (CI running)

Questions
1. Does the drag feel right? Recommended: try a full box, then merge or tell me what to change.
```

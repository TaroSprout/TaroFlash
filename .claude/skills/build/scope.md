Choose the next build from the epic at <epic-url>.

Read the epic per `For one build` in `.claude/skills/epic/read.md`, with `<base>` as the base branch, and
follow its `What counts`, `Ownership`, and `Fog` rules. Read each weighed piece's mock statuses from Figma,
per `Ready for dev` in `.claude/rules/mock-authoring.md`. Write nothing to Notion or the repo.

## Pick

- **The piece asked for is `<piece>`.** When it names one, work toward it and no other; when it is `none`,
  take the first ready entry in `Next`, and list each one you passed over with what it waits on.
- **A piece that is part of a `Next` entry's concept belongs to that entry**, whatever words the user gave it.
- **Another job is already on each of these**: <taken>. Avoid them, or when you can't, take the least
  overlap and name it.
- **Check yourself whether an entry is ready**, and report each line that is out of date.
- **When no piece was asked for and your build doesn't move the current chapter on, say in one line what
  would**, per `The current chapter` in `.claude/skills/epic/read.md`. It never reorders `Next`.

## What can be built

- **Buildable** means owned by this epic, not yet on `<base>`, and described by an approved rule or a
  `Ready for dev` mock, never by an unchecked `Sign-off` item, a rule one would replace, `Fog`, or
  `Graveyard`.
- **Work that puts something on screen needs a `Ready for dev` mock of it**, even when a rule or a listed
  value describes it, and leaves out the pieces of that mock `Fog` names.
- **Scope nothing that breaks `Principles`**, and name things as `Naming` does.
- **A piece is blocked** when every step left toward it waits on fog or on a neighbour's part that isn't on
  `<base>`. One that waits only on an open PR isn't: scope it on that PR's branch and name the PR.
- **A `Play` or `Numbers` question never blocks the thing its answer has to come from.**

## Size it

- **Cap a build at 600 added lines including tests**, leaving out generated files and the lockfile. Estimate
  it per file touched, marked as an estimate.
- **When the entry has a design, take the next step that makes sense**, toward the piece asked for if there is
  one, and say where the code calls for departing from it.
- **When the entry has no design, propose one in place of a build, whatever its size**: the main idea, which
  part owns what, rough steps that take in every line the entry holds, the choice it hinges on most, and
  what is already fixed around it. Asked to just build it, scope the first step.
- **Scope a piece that belongs to no entry directly when it fits the cap**, with no entry and no design. When
  it doesn't fit, propose a design the same way, with the `Next` entry to hold it.
- **A step ships on its own and leaves the code in a shape you'd choose.** When it only fits by working
  around existing code, propose the change that makes it fit as its own build first, which needs no rule or
  mock.
- **Scope what the app's guards already pass**: read each check in `scripts/guards/checks/` and each lint
  rule in `vite.config.ts` that covers a file the build touches.

## Entries for `Next`

- **When fewer than two entries are ready, propose more**, up to about three in all, each a concept per `Tabs`
  in `.claude/rules/epic-authoring.md`, from every `Not built` rule and all of `Fog`. Order them by
  what the current chapter still needs, then by what the most other work waits on, and leave every entry already there where it is.
- **When no piece was asked for and no entry is ready, propose a design for the first ready one you
  propose.**
- **Name the entry that each unscheduled rule the build touches or leaves for later joins**, or a new one to
  propose when none fits, per `Unscheduled rules` in `.claude/skills/epic/core.md`.

## Report

- **A build**: what it is, its rules and gaps per `Rules and gaps` in `.claude/skills/epic/read.md`, the
  steps left, and how it works: the main idea it rests on, which part owns what, and what it replaces, in
  plain words. A gap never blocks it.
- **Or a design**, in the same plain words.
- **Or no build, only when the piece asked for, or else every piece, is blocked or not buildable**: the
  topic of fog that blocks the most, with its heading and what it waits on; then each mock that is missing or isn't
  `Ready for dev`, each `Sign-off` item that needs only the user's check, and each neighbour's part, with
  its epic and any build of it in progress.
- **Apart from those**, your proposal for `Next` and the entry each unscheduled rule joins.

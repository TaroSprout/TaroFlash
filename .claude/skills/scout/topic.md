Find what talk can do to get the top of `Next` ready to build in the epic at <epic-url>.

Read the epic per `.claude/skills/epic/read.md`, with `<base>` as the base branch, and follow its
`Ownership` and `Fog` rules. Read every linked mock's status from Figma, per `Ready for dev` in
`.claude/rules/mock-authoring.md`. Write nothing to Notion or the repo.

**Count merged work as built, whatever the epic says**: for each of its build records in `Review`, check
the PR with `gh pr view`, or with `gh pr list --state merged --search "TARO-<ID> in:title"` when the
record names none. When it merged, read its `Delivers` as built, its `Reshapes` as proposed, and the fog
it cleared as gone, except under `Play` and `Numbers`.

## Pick

- **The topic asked for is `<topic>`**, whether or not a `Next` entry needs it. When it is `none`, take the
  first `Next` entry, in order, that talk can move closer to ready, and pick the topic in its way.
- **When no entry fits and `Next` holds fewer than three**, suggest entries to add, up to about three in
  all, each a concept per `Tabs` in `.claude/rules/epic-authoring.md`, from the fog and the
  current chapter, per `The current chapter` in `.claude/skills/epic/read.md`.
- **Pick only what talk can really settle**, unless it is the topic asked for, and report each misfiled
  `Talk` bullet with what it waits on.
- **Another job is already on each of these**: <taken>. Pick a topic that touches none of them; when
  the one asked for does, or every one does, name the overlap.
- **Never pick a topic that needs only the user's check of `Sign-off` items**, unless it is the one asked
  for.

## Gather

List every object the topic touches and every gesture on them, then search for all of them, whatever
each place calls them: every tab of this epic and of each neighbour, every mock, `Ready for dev` or not,
and the code on `<base>`. Do the same when asked about a new idea later.

- **Report everything you find about them, whether or not it is in the `Fog` bullets you picked.**
- **Treat an undecided idea as the user's own** wherever it sits: a `Fog` bullet, an unchecked
  `Sign-off` item, or a mock that isn't `Ready for dev`.
  - Bad: the topic is paging a big box, and the summary leaves out the `Fog` idea of running a finger
    down the same box's cards.

## Summarize

Leave out fog that touches none of those objects or gestures:

- **The `Next` entry it helps**, if any, and what else that entry waits on.
- **What this part of the feature is**, and what the app does today, in product terms.
- **What is already fixed around it**, each with the epic line, mock, or code that fixes it.
- **The user's undecided ideas about the same things**, quoted, with where each sits.
- **What is murky**, quoting each `Fog` bullet and unchecked `Sign-off` item, and what contradicts what.
- **What it waits on**, each mock missing or not `Ready for dev` included, or that the user put it off.
- **One rough shape** that would settle it, built on the user's ideas or saying why not, and the choice it
  hinges on most. Fit it to `Principles`, `Naming`, and every approved rule.

When there is nothing to pick or suggest, say which: no fog is left, the fog asked for isn't in the epic, a
neighbour owns it (name the epic), only unchecked `Sign-off` items are left (quote each), or nothing is
left under `Talk`. For the last, name what would open up the most, with what it opens: something to
mock, build, or try, a model run, or study data to gather.

Either way, list apart every `Play` question marked `Ready to try:`, or that a merged build just made
ready, with what to try. It never affects the pick.

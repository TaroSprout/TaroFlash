Pick the topic of fog to clear next in the epic at <epic-url>.

Read the epic per `.claude/skills/epic/read.md`, with `<base>` as the base branch, and follow its
`Ownership` and `Fog` rules. Read every linked mock's status from Figma, per `Ready for dev` in
`.claude/rules/mock-authoring.md`. Write nothing to Notion or the repo.

**Count merged work as built, whatever the epic says**: for each of its build records in `Review`, check
the PR with `gh pr view`, or with `gh pr list --state merged --search "TARO-<ID> in:title"` when the
record names none. When it merged, read its `Delivers` as built, its `Reshapes` as proposed, and the fog
it cleared as gone, except under `Play` and `Numbers`. Read a question that waited on any of that as under
the heading for what it still waits on, or `Talk` when nothing is left, but never one the user put off.

## Pick

- **The topic asked for is `<topic>`.** When it is `none`, pick the topic under `Talk` that blocks the
  most remaining work.
- **Pick only what talk can really settle**, unless it is the topic asked for, and report each misfiled
  `Talk` bullet with what it waits on.
- **Another job is already on each of these**: <taken>. Pick a topic that touches none of them; when
  the one asked for does, or every one does, name the overlap.
- **Cap a topic at one sitting and about one build's worth of work.** When the fog is bigger, pick the
  part the rest depends on.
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

- **What this part of the feature is**, and what the app does today, in product terms.
- **What is already fixed around it**, each with the epic line, mock, or code that fixes it.
- **The user's undecided ideas about the same things**, quoted, with where each sits.
- **What is murky**, quoting each `Fog` bullet and unchecked `Sign-off` item, and what contradicts what.
- **What it waits on**, or that the user put it off, when it isn't under `Talk`, and what waits on it.
- **Each mock it needs** that is missing or isn't `Ready for dev`.
- **One rough shape** that would settle it, built on the user's ideas or saying why not, and the choice it
  hinges on most. Fit it to `Principles`, `Naming`, and every approved rule.

When there is no topic to pick, say which: no fog is left, the fog asked for isn't in the epic, a
neighbour owns it (name the epic), only unchecked `Sign-off` items are left (quote each), or nothing is
left under `Talk`. For the last, name what would open up the most, with what it opens: something to
mock, build, or try, a model run, or study data to gather.

Either way, list apart every `Play` question marked `Ready to try:`, or that a merged build just made
ready, with what to try. It never affects the pick.

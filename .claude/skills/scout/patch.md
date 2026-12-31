Pick the patch of fog to clear next in the epic at <epic-url>.

Read the epic per `.claude/skills/epic/read.md`, with `<base>` as the base branch, and follow its
`Ownership` and `Fog` rules.

- **Read every linked mock's status from Figma**, per `Ready for dev` in
  `.claude/rules/mock-authoring.md`.
- **The patch asked for is `<patch>`.** When it names one, pick the fog it describes; when it is
  `none`, pick the patch under `Talk` that blocks the most remaining work.
- **Check that talk can really settle a `Talk` patch before picking it.** When it can't, pick again, and
  report each misfiled bullet with what it waits on.
- **Another job is already on each of these**: <taken>. Pick a patch that touches none of them; when
  the patch asked for does, or every patch does, name the overlap.
- **Cap a patch at one sitting and about one build's worth of work.** When the fog is bigger, pick the
  part the rest depends on.
- **Never pick a patch whose every question is an unchecked `Decided` item that needs only the user's
  check**, unless it is the patch asked for.
- **Fit the rough shape to `Principles`, `Naming`, and everything `Shape` and checked `Decided` items
  already fix.**

## Gather

Once the patch is picked, list every object it touches and every gesture on them, then search for all
of them, whatever each place calls them, never only for the `Fog` bullets you picked:

- **Search every tab of this epic and of each neighbour**, every mock, `Ready for dev` or not, and the
  code on `<base>`.
- **Report everything you find about them, inside the patch or not.**
- **Treat an undecided idea as the user's own** wherever it sits: a `Fog` bullet, an unchecked
  `Decided` item, or a mock that isn't `Ready for dev`.
  - Bad: the patch is paging a big box, and the summary leaves out the `Fog` idea of running a finger
    down the same box's cards.
- **When you are asked about a new idea later, gather for it the same way.**

## Summarize

Mention no fog that touches none of those objects or gestures:

- **What this part of the feature is**, in product terms.
- **What is already fixed around it**, each with the epic line, mock, or code that fixes it.
- **The user's undecided ideas about the same things**, each quoted, with its mock and where it sits.
- **What contradicts what**, quoting both sides.
- **What the app does today** with the same things, and which system does it.
- **What is murky**, quoting each `Fog` bullet and unchecked `Decided` item the patch holds.
- **What it waits on**, or that the user put it off, when it isn't under `Talk`.
- **What waits on it.**
- **One rough shape** that would settle the whole patch, built on the user's undecided ideas or saying
  why it leaves one out, and the choice it hinges on most.
- **Each mock it needs** that is missing or isn't `Ready for dev`.

When there is no patch to pick, say which: no fog is left, the fog asked for isn't in the epic, a
neighbour owns it (name the epic), only unchecked `Decided` items are left (quote each), or nothing is
left under `Talk`. For the last, name what would open up the most, with what it opens: something to
mock, build, or try, a model run, or study data to gather. Name each missing mock too.

Whether or not you picked a patch, list apart every `Play` question in the epic marked `Ready to try:`,
with what to try. It never affects the pick.

Write nothing to Notion or the repo.

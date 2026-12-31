Pick the patch of fog to clear next in the epic at <epic-url>.

Read the epic per `.claude/skills/epic/read.md`, with `<base>` as the base branch, and follow its
`Ownership` and `Fog` rules.

- **Read every linked mock's status from Figma**, per `Ready for dev` in
  `.claude/rules/mock-authoring.md`.
- **The patch asked for is `<patch>`.** When it names one, pick the fog it describes; when it is
  `none`, pick the patch that blocks the most remaining work.
- **Another job is already on each of these**: <taken>. Pick a patch that touches none of them; when
  the patch asked for does, or every patch does, name the overlap.
- **Cap a patch at one sitting and about one build's worth of work.** When the fog is bigger, pick the
  part the rest depends on.
- **Never pick a patch that only a mock can settle**, or one whose every question is an unchecked
  `Decided` item that needs only the user's check, unless it is the patch asked for.
- **Fit the rough shape to `Principles`, `Naming`, and everything `Shape` and checked `Decided` items
  already fix.**

Summarize the patch, and mention no other fog:

- **What this part of the feature is**, in product terms.
- **What is already fixed around it**, each with the epic line, mock, or code that fixes it.
- **What is murky**, quoting each `Fog` bullet and unchecked `Decided` item the patch holds.
- **What waits on it.**
- **One rough shape** that would settle the whole patch, and the choice it hinges on most.
- **Each mock it needs** that is missing or isn't `Ready for dev`.

When there is no patch to pick, say which: no fog is left, the fog asked for isn't in the epic, a
neighbour owns it (name the epic), only mocks are missing (name each), or only unchecked `Decided`
items are left (quote each). Write nothing to Notion or the repo.

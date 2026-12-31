Choose the next build from the epic at <epic-url>.

Read the epic per `.claude/skills/epic/read.md`, with `<base>` as the base branch, and follow its
`Ownership` and `Fog` rules.

- **Read every linked mock's status from Figma**, per `Ready for dev` in
  `.claude/rules/mock-authoring.md`.
- **Buildable** means owned by this epic, not yet on `<base>`, and described by `Shape`, a
  `Ready for dev` mock, or a checked `Decided` item. An unchecked `Decided` item, a mock that isn't `Ready for dev`, and anything in
  `Fog` or `Graveyard` are not buildable.
- **A `Ready for dev` mock with a piece named in `Fog` is buildable except for that piece.**
- **Work that puts something on screen is buildable only from a `Ready for dev` mock of it**, even
  when `Shape`, `Values`, or a checked `Decided` item describes it.
- **Scope nothing that breaks `Principles`**, and name things as `Naming` does.
- **Another job is already on each of these**: <taken>. Pick a piece that touches none of them; when
  every piece does, pick the one that overlaps least and name the overlap.
- **A piece that waits only on code in an open PR isn't blocked** — scope it on that PR's branch and
  name the PR.
- **A piece is blocked** when it, or an unbuilt piece it needs, waits on fog or on a neighbour's part
  that isn't on `<base>`.
- **A `Play` or `Numbers` question never blocks the thing its answer has to come from**, such as what the
  user has to try.
- **Pick the piece that has to land before the most other remaining work from the buildable pieces
  that aren't blocked**, breaking ties toward foundations over polish.
- **List each blocked piece that would have come ahead of it**, one line each, with what it waits on:
  the fog, the mock, or the neighbour's part and the epic that owns it.
- **Scope no build only when every remaining piece is blocked.**
- **When you scope no build, name the patch of fog that blocks the most remaining work**, in one line,
  with its heading, what it waits on, and what waits on it.
- **When you scope no build, list apart from that patch** each mock that is missing or isn't
  `Ready for dev`, with what waits on it, and each unchecked `Decided` item that needs only the user's
  check.
- **When you scope no build, list each neighbour's part a piece waits on**: the part, the epic that
  owns it, and that epic's build record for it when one is `In Progress` or `Review`.
- **Scope a design the app's guards already pass.** For every file the build touches, read each
  check in `scripts/guards/checks/` whose files cover it, with its `why` and `fix`, and each rule
  the `lint` section of `vite.config.ts` applies to it, custom rules from `scripts/lint-rules/`
  included.
- **When the obvious design trips a guard or lint rule, scope the compliant design and name the rule
  it answers**; when two compliant designs both fit, give both with your recommendation for the
  sign-off to pick.
- **Cap a build at 600 added lines including tests** — deleted lines don't count — excluding
  generated files and the lockfile; smaller is better. When the chosen piece is bigger, propose the
  largest slice of it that ships on its own and name what it leaves.
- **Estimate the size by naming the files touched and an added-line count per file**, marked as an
  estimate.

Summarize the build you chose, how it works, and the blocked pieces ahead of it, or what blocks the
epic when every remaining piece is blocked. How it works is the main system or design idea the build
rests on, which part owns what, and what it replaces, in plain words that explain each named system.
Write nothing to Notion or the repo.

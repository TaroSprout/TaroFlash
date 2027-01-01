Choose the next build from the epic at <epic-url>.

Read the epic per `For one build` in `.claude/skills/epic/read.md`, with `<base>` as the base branch, and
follow its `What counts`, `Ownership`, and `Fog` rules.

- **Read the status of every mock of each piece you weigh from Figma**, per `Ready for dev` in
  `.claude/rules/mock-authoring.md`.
- **Buildable** means owned by this epic, not yet on `<base>`, and described by an approved rule or a
  `Ready for dev` mock. An unchecked `Sign-off` item, a rule one would replace, a mock that isn't
  `Ready for dev`, and anything in `Fog` or `Graveyard` are not buildable.
- **A `Ready for dev` mock with a piece named in `Fog` is buildable except for that piece.**
- **Work that puts something on screen is buildable only from a `Ready for dev` mock of it**, even
  when a rule or a listed value describes it.
- **Scope nothing that breaks `Principles`**, and name things as `Naming` does.
- **The piece asked for is `<piece>`.** When it names one, by a `Next` entry's name or in the user's own
  words, scope toward that piece and no other; when it is `none`, take the first ready entry in `Next`
  that no other job touches.
- **Scope one step toward the piece's outcome**: the smallest that ships on its own and leaves the code
  in a shape you'd choose. Name the steps left.
- **Never squeeze an outcome such as retiring a demo into one step**: it is reached as a result of its
  steps.
- **Check what an entry waits on yourself**: one is ready when it isn't blocked and no build record in
  progress is building toward it, whatever its line says. Report each line that is out of date.
- **Propose entries for `Next` when fewer than three are ready**, a first order when it has none:
  - **Read every section's `Not built` and all of `Fog` first.**
  - **Order them by what the current chapter still needs, then by what has to land before the most other
    remaining work**, breaking ties toward foundations over polish, and bring the tab to about five.
  - **Give each as `.claude/rules/epic-authoring.md` writes one**, with its place in the order, and leave
    every entry already there where it is.
  - **When no piece was asked for and no entry already there is ready, scope the first ready one you
    propose.**
- **Work out what the current chapter needs when you propose entries or no piece was asked for**, per
  `The current chapter` in `.claude/skills/epic/read.md`.
- **The chapter never changes the order of entries already in `Next`, or the piece asked for.**
- **When no piece was asked for and the build you chose doesn't move the current chapter on, say in one
  line what would**, in this epic or another.
- **However many are ready, write an entry for each approved rule the build touches or leaves for later
  that is unscheduled**, per `Unscheduled rules` in `.claude/skills/epic/core.md`, with the rule and its
  place in the order.
- **Another job is already on each of these**: <taken>. When every ready
  entry touches one, take the one that overlaps least and name the overlap. When the piece asked for
  does, scope it and name the overlap.
- **A piece that waits only on code in an open PR isn't blocked** — scope it on that PR's branch and
  name the PR.
- **A piece is blocked** when every step left toward it, or an unbuilt piece that step needs, waits on fog
  or on a neighbour's part that isn't on `<base>`.
- **A `Play` or `Numbers` question never blocks the thing its answer has to come from**, such as what the
  user has to try.
- **List each entry you passed over**, one line each, with what it waits on: the fog, the mock, the check,
  the neighbour's part and the epic that owns it, or the job on it. Skip this when a piece was asked
  for.
- **Scope no build only when the piece asked for is blocked or not buildable, or, with none asked for,
  when every remaining piece is blocked.** Say which, and why.
- **When you scope no build, name the topic of fog that blocks the piece asked for**, or with none asked
  for, the one that blocks the most remaining work, in one line, with its heading, what it waits on,
  and what waits on it.
- **When you scope no build, list apart from that topic**, for the piece asked for or else for the whole
  epic, each mock that is missing or isn't `Ready for dev`, with what waits on it, and each unchecked
  `Sign-off` item that needs only the user's check.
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
  generated files and the lockfile. Split a step that is bigger.
- **When a step only fits by wrapping, overriding, or working around existing code, propose the change
  that makes it fit as its own build first**, even when the step is under the cap. That change needs no
  rule or mock of its own.
- **Estimate the size by naming the files touched and an added-line count per file**, marked as an
  estimate.
- **Find the chosen build's rules and gaps** per `Rules and gaps` in `.claude/skills/epic/read.md`. A
  gap never blocks the build.

Summarize the build you chose, how it works, its rules, its gaps, the steps left, and the entries you
passed over, or what blocks it when you scope no build. How it works is the main system or design idea
the build rests on, which part owns what, and what it replaces, in plain words that explain each named
system. Give your proposal for `Next` and the entries for unscheduled rules each apart, when you have
any.
Write nothing to Notion or the repo.

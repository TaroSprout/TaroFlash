Find the single highest-value refactor in what the epic at <epic-url> has already built.

Read the epic per `.claude/skills/epic/read.md`, with `<base>` as the base, and follow its
`Ownership` rules.

- **The built part** is what each `Shape` section's `Built` toggle describes, plus every item and step
  ending in `(built)`, minus every part a neighbour owns. Start from it.
- **Planned** means every other `Not built` rule and `Sign-off` item, every `Fog` bullet, and
  the work of every one of the epic's build records in `In Progress` or `Review`. Something already
  built that a `Play` or `Numbers` question needs its answer from is built, not planned.
- **The feature filter is `<feature>`.** When it names a feature, the scope is where that feature
  overlaps the built part; when it is `none`, the scope is the whole built part.
- **Answer the brief in `.claude/skills/refactor/step-1.md`** with this scope as the feature's full
  bounds and `<base>` as its base.
- **Make each `Done when` criterion product-observable.**
- **Name each rule whose wording the refactor makes wrong**, one line each, as the new text and the text
  it replaces, and each rule in `Not built` or `Sign-off` it finishes, verbatim.
- **Name each design in `Next` the refactor makes wrong**, with what is true instead.
- **Name each approved rule the refactor touches or leaves for later that is unscheduled**, per
  `Unscheduled rules` in `.claude/skills/epic/core.md`, with the `Next` entry it joins and its place among
  the steps, or a new one to propose when none fits.

Summarize the refactor you chose. Write nothing to Notion or the repo.

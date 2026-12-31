Find the single highest-value refactor in what the epic at <epic-url> has already built.

Read the epic per `.claude/skills/epic/read.md`, with `<base>` as the base, and follow its
`Ownership` rules.

- **The built part** is what `Shape` describes, minus everything still planned and every part a
  neighbour owns.
- **Planned** means every `Decided` item, checked or unchecked, every `Fog` bullet, and
  the work of every one of the epic's build records in `In Progress` or `Review`. Something already
  built that a `Play` or `Numbers` question needs its answer from is built, not planned.
- **The feature filter is `<feature>`.** When it names a feature, the scope is where that feature
  overlaps the built part; when it is `none`, the scope is the whole built part.
- **Answer the brief in `.claude/skills/refactor/step-1.md`** with this scope as the feature's full
  bounds and `<base>` as its base.
- **Make each `Done when` criterion product-observable.**
- **Name each `Shape` edit the refactor makes**, one line each, as the new `Shape` text and the
  text it replaces; a refactor that leaves `Shape` accurate names none.

Summarize the refactor you chose. Write nothing to Notion or the repo.

Plan this change:

<proposal>

Answer the brief in `.claude/skills/plan-build/plan.md` with this change as its proposal,
`<base>` as its base, and <plan-path> as its plan path.

The change is one build of the epic at <epic-url>. Before planning, read the epic per
`.claude/skills/epic/read.md` and follow its `Ownership` rules.

- **Design for the whole epic, build only the proposal.** Choose boundaries, names, data shapes, and
  file locations that the epic's later builds extend without rework.
- **Plan from the design in the `Next` entry the proposal builds toward**, when it has one, and name each
  departure from it in your summary, with why.
- **Keep every home `Shape` gives a piece**: which system owns it and what it must not know about. When
  one can't work, say so first in your summary, never move it.
- **When the proposal can only be built by wrapping, overriding, or working around existing code, say so
  first in your summary**, with the reshaping that would avoid it, and write no plan.
- **An answer or default the proposal gives for a gap is settled**, even when the epic's `Sign-off`
  item for it is unchecked.
- **Name every place the plan departs from a rule, and every gap it fills** where a rule is unclear or
  missing, sorted per `Rules and gaps` in `.claude/skills/epic/read.md`, in your summary, as what the
  user will see. Numbers alone don't count.
  - Bad: `The table scales from 0.98 to 0.70.`
  - Good: `Things on the table shrink to clear the pouch, and never move down.`, then
    `The epic says only that they clear it.`
- **When a later build needs the same logic as this one, plan that logic as a shared unit now**, in
  the place both reach it, with only the behaviour this build calls.
  - Bad: the payout maths inline in the one view this build adds, when `Shape` gives two more views
    the same payout.
  - Good: a payout helper this build's view calls, holding no option only the later views need.
- **Only approved rules, the entry's design, and mocks marked `Ready for dev`
  (`.claude/rules/mock-authoring.md`) justify a shared unit.** An unchecked `Sign-off` item, any other mock, or a `Fog`
  bullet, a mock piece it names included, is unsettled: name any choice in the plan that would close it
  off, and never design toward one answer. Nothing in `Graveyard` is coming.
- **When the change can't be built without changing a neighbour's part, say so first in your
  summary**, naming the part and its epic.
- **Add a `What's to come` section to the plan**: each choice made for a later build, the epic line
  that calls for it, and what this build leaves out of it. Write `None` when no later build bears on
  this one.
- **Name in your summary each approved rule the plan touches or leaves for later that is unscheduled**, per
  `Unscheduled rules` in `.claude/skills/epic/core.md`, with the `Next` entry it joins and its place among
  the steps, or a new one to propose when none fits.

Write nothing to Notion.

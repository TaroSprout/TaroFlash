# Golden Rules

- **Never run the full `vp test` suite locally — that's CI's job.** Run only the test files covering what changed: `vp test <paths>`. The Swift suite is exempt — CI doesn't run it.
- **NEVER ship user-facing copy in code without my sign-off.** Any new or changed string the app shows a user — button labels, headings, empty states, toasts, alerts, error messages — stops and asks before it lands in code. Offer at least 3 reasonably-varied options per line and let me pick; never choose for me, never defer it to "wording TBD". Reusing an existing string is fine, but say which one. An unattended run that can't ask writes the literal `COPY-TBD`, which fails CI until I settle it.
- **Copy in a mock you're implementing from is already signed off.** Figma or otherwise — use it as written, no asking.
- **Copy outside shipped code is yours to write freely.** Text in mocks, epics, plans, and other working artifacts needs no asking and never gets `COPY-TBD`.
- **Never verify visually in the browser.** Don't open Chrome, curl the dev server, or screenshot a page to check that a change "looks right" — I always confirm visually myself and will give you that feedback directly. Your visual read is worse than mine, so it adds false confidence rather than verification. Driving the browser to _debug_ something genuinely broken is fine and encouraged; the ban is on verification, not on debugging. When the symptom itself is only observable running — visual, animation, CSS-timing, layout — capture the actual broken behavior in the browser (e.g. a computed-style trace over time) before dispatching a fix; reasoning from source alone about a running-only symptom is a guess, not a diagnosis.
- **A diagnostic ask stops there.** When I ask what's wrong or why something broke, that's the
  whole ask — no source edit, no format/type-check pass, no test run, no subagent dispatch, even when
  the fix is small and obvious. Name the fix in your answer; building it waits for a separate ask to
  build it.
- **Wiring logic doesn't license inventing UI.** When I ask you to wire up state, behaviour, or a composable, write the script side — refs, computeds, handlers — plus only the structural markup the logic actually needs. Building UI out of **existing paradigms** (`ui-kit` / `layout-kit` primitives, an established pattern from a sibling view) is fine. Inventing novel controls, layouts, or one-off styled elements I didn't ask for is not — expose the state and let me build it.
- **A failing lint rule or guard means refactor the code, never loosen the rule.** Don't raise a cap,
  downgrade a rule to `warn`/`off`, grow a baseline, add a suppression directive (`oxlint-disable`, `@ts-expect-error`,
  `@ts-ignore`), widen an ignore, apply `allowlist-reset`, or move code out of a rule's reach —
  count-gaming included. On any guard or lint failure, read [`guards`](.claude/rules/guards.md)
  before touching code.
- **A subagent call is background or foreground on purpose, never by accident.** Dispatch with
  `run_in_background` whenever the subagent's work should outlive an interrupt — anything you don't
  need synchronously to keep going. Only wait on a subagent in the foreground when
  its result is the very next thing you need; an interrupt cancels whatever's still running there, so
  a foreground call is a deliberate bet that you won't need to interrupt before it returns.
- **A cheaper proxy's pass is not evidence for what it doesn't check — say so at the site that uses
  it.** A quick check standing in for a slower one, a report standing in for opening the file
  yourself, an echoed response standing in for confirmation: none of these prove anything beyond what
  they actually inspect.
- **Delete every code comment on a line your diff adds — new, moved, or carried over with relocated
  code alike.** Exempt (not comments): a machine directive (`eslint-`, `@ts-`/`@ts-expect-error`,
  `istanbul ignore`, `c8 ignore`) and `COPY-TBD`. A comment on a line the diff doesn't add stays put.
- **A conversation about one epic, started without a job skill, gets the epic's name in its title** —
  per [`job`](.claude/skills/job/core.md#name-the-session), with no sidebar section and no kind in front.
- `.claude/**` and this file **are always in scope, whatever the task.** What triggers the edit decides
  how much you check with me first:
  - I show intent to change a rule or skill: make the change.
  - A rule or skill conflicts with another, or clearly caused what I'm commenting on: name the file
    and line, propose the fix, and wait for my go-ahead.
  - The fix is small and doesn't change what a rule asks for (typo, dead link, stale path): make it
    and tell me.
  - How the change ships: [`git-workflow`](.claude/rules/git-workflow.md).

# Where the knowledge lives

This file carries only the rules that hold everywhere. Everything else lives in a file that reaches
you when it applies: **`.claude/rules/*.md` with a `paths:` list auto-load the moment you read a
matching file** — don't go hunting for them, and don't restate them in epics or code comments.

Always in context alongside this file: [`toolchain`](.claude/rules/toolchain.md) (`vp`, never `pnpm`) ·
[`git-workflow`](.claude/rules/git-workflow.md) (branches, PRs) ·
[`commit-authoring`](.claude/rules/commit-authoring.md) (Conventional Commits, squash) ·
[`response-authoring`](.claude/rules/response-authoring.md) (how you reply to me).

**Writing anything gets a spec.** [`authoring`](.claude/rules/authoring.md) holds the five principles
every artifact shares; each `*-authoring` sibling adds what is specific to a rule, epic,
commit, or reply — and [`rule-authoring`](.claude/rules/rule-authoring.md) shapes them all.

| Working on                               | Loads / read                                                                                                                                                                                                                |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Where code lives, which doc governs it   | [`architecture`](.claude/rules/architecture.md)                                                                                                                                                                             |
| Any `.ts` / `.vue`                       | [`code-style`](.claude/rules/code-style.md), [`FE-formatting`](.claude/rules/FE-formatting.md), [`animations`](.claude/rules/animations.md), [`safari-gotchas`](.claude/rules/safari-gotchas.md)                            |
| A `.vue` file                            | [`vue-templates`](.claude/rules/vue-templates.md), [`vue-script-order`](.claude/rules/vue-script-order.md), [`vue-props`](.claude/rules/vue-props.md), [`css`](.claude/rules/css.md), [`theming`](.claude/rules/theming.md) |
| Copy, locales                            | [`i18n`](.claude/rules/i18n.md)                                                                                                                                                                                             |
| The dealer's lines                       | [`dealer-voice`](.claude/rules/dealer-voice.md) — read by name for a mock or an epic                                                                                                                                        |
| `src/api/`, server data & caching        | [`server-state`](.claude/rules/server-state.md)                                                                                                                                                                             |
| `src/composables/`                       | [`composables`](.claude/rules/composables.md)                                                                                                                                                                               |
| `src/views/`                             | [`skeleton-loading`](.claude/rules/skeleton-loading.md), [`study-session-architecture`](.claude/rules/study-session-architecture.md)                                                                                        |
| `src/sfx/`                               | [`sfx`](.claude/rules/sfx.md)                                                                                                                                                                                               |
| The rebuilt game's sound effects         | [`game-sound`](.claude/rules/game-sound.md)                                                                                                                                                                                 |
| `supabase/` — migrations, RLS, functions | [`supabase`](.claude/rules/supabase.md) — **never `supabase db reset`**, always `migration up`                                                                                                                              |
| Code lookups, the quality-delta gate     | [`ripwire`](.claude/knowledge/ripwire.md) — read by name; it doesn't auto-load                                                                                                                                              |
| Power-up and moon card art, Figma        | [`powerup-card-art`](.claude/knowledge/powerup-card-art.md) — read by name; it doesn't auto-load                                                                                                                            |
| Mocks, Figma                             | [`mock-authoring`](.claude/rules/mock-authoring.md) — read by name; it doesn't auto-load                                                                                                                                    |
| A guard or custom lint failure           | [`guards`](.claude/rules/guards.md)                                                                                                                                                                                         |
| Skills and agents                        | [`skill-authoring`](.claude/rules/skill-authoring.md)                                                                                                                                                                       |
| Epics, build records, the Task Board     | [`epic-authoring`](.claude/rules/epic-authoring.md) + [`task-board-schema`](.claude/rules/task-board-schema.md) — read by name; they don't auto-load                                                                        |

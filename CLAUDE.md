# Golden Rules

- **Tests start the moment the work they cover is done — that's the trigger, not a spoken ask.** While a feature, fix, or refactor is still in progress: no checking, running, writing, or updating tests, not after edits, not after refactors, not for reported bugs, not for coverage, not "while I'm here." At most, note in one line that tests may need attention, then keep going. The instant that unit of work is finished — before you commit it or call it done — write and run its tests without waiting to be told. (`/update-tests` and other test-invoking skills/agents still cover a standalone pass on already-shipped code.)
- **Never run the full `vp test` suite locally — that's CI's job.** Run only the test files covering what changed: `vp test <paths>`. The Swift suite is exempt — CI doesn't run it ([`ios`](.claude/rules/test-authoring/ios.md)).
- **NEVER write user-facing copy without my sign-off.** Any new or changed string a user reads — button labels, headings, empty states, toasts, alerts, error messages, ticket ACs quoting copy — stops and asks. Offer at least 3 reasonably-varied options per line and let me pick; never choose for me, never defer it to "wording TBD". Reusing an existing string is fine, but say which one. An unattended run that can't ask writes the literal `COPY-TBD`, which fails CI until I settle it. This applies everywhere, not just in tickets.
- **Never verify visually in the browser.** Don't open Chrome, curl the dev server, or screenshot a page to check that a change "looks right" — I always confirm visually myself and will give you that feedback directly. Your visual read is worse than mine, so it adds false confidence rather than verification. Driving the browser to _debug_ something genuinely broken is fine and encouraged; the ban is on verification, not on debugging. When the symptom itself is only observable running — visual, animation, CSS-timing, layout — capture the actual broken behavior in the browser (e.g. a computed-style trace over time) before dispatching a fix; reasoning from source alone about a running-only symptom is a guess, not a diagnosis.
- **A diagnostic ask, or a ticket-cutting ask, stops there.** When I ask what's wrong, why something
  broke, or to cut a ticket for it, that's the whole ask — no source edit, no format/type-check pass,
  no test run, no subagent dispatch, even when the fix is small and obvious. Name the fix in your
  answer, or write it into the ticket; building it waits for a separate ask to build it.
- **Wiring logic doesn't license inventing UI.** When I ask you to wire up state, behaviour, or a composable, write the script side — refs, computeds, handlers — plus only the structural markup the logic actually needs. Building UI out of **existing paradigms** (`ui-kit` / `layout-kit` primitives, an established pattern from a sibling view) is fine. Inventing novel controls, layouts, or one-off styled elements I didn't ask for is not — expose the state and let me build it.
- **A failing lint rule or guard means refactor the code, never loosen the rule.** Don't raise a cap,
  downgrade a rule to `warn`/`off`, grow a baseline, add a suppression directive (`oxlint-disable`, `@ts-expect-error`,
  `@ts-ignore`), widen an ignore, apply `allowlist-reset`, or move code out of a rule's reach — find
  why the code fails and fix that. When the refactor needs my decisions, ask about the refactor,
  never whether to loosen.
- **A subagent call is background or foreground on purpose, never by accident.** Dispatch with
  `run_in_background` whenever the subagent's work should outlive an interrupt — anything you don't
  need synchronously to keep going. Only wait on a subagent in the foreground when
  its result is the very next thing you need; an interrupt cancels whatever's still running there, so
  a foreground call is a deliberate bet that you won't need to interrupt before it returns.
- **A cheaper proxy's pass is not evidence for what it doesn't check — say so at the site that uses
  it.** A quick check standing in for a slower one, a report standing in for opening the file
  yourself, an echoed response standing in for confirmation: none of these prove anything beyond what
  they actually inspect.
- **No one writes a code comment except the `comment-author` agent.** Not a builder, not an ad hoc
  edit — everyone else produces comment-free code. Exempt (not comments): a machine directive
  (`eslint-`, `@ts-`/`@ts-expect-error`, `istanbul ignore`, `c8 ignore`) and `COPY-TBD`. Shape and gates: [`comment-authoring`](.claude/knowledge/comment-authoring.md) — read by
  name, never auto-loaded.
- Confirm this file loaded by printing message to console on startup.

# Where the knowledge lives

This file carries only the rules that hold everywhere. Everything else lives in a file that reaches
you when it applies: **`.claude/rules/*.md` with a `paths:` list auto-load the moment you read a
matching file** — don't go hunting for them, and don't restate them in tickets or code comments.

Always in context alongside this file: [`toolchain`](.claude/rules/toolchain.md) (`vp`, never `pnpm`) ·
[`git-workflow`](.claude/rules/git-workflow.md) (branches, PRs) ·
[`commit-authoring`](.claude/rules/commit-authoring.md) (Conventional Commits, squash) ·
[`response-authoring`](.claude/rules/response-authoring.md) (how you reply to me).

**Writing anything gets a spec.** [`authoring`](.claude/rules/authoring.md) holds the five principles
every artifact shares; each `*-authoring` sibling adds what is specific to a rule, comment, ticket, test,
commit, or reply — and [`rule-authoring`](.claude/rules/rule-authoring.md) shapes them all.

| Working on                               | Loads / read                                                                                                                                                                                                                                        |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Where code lives, which doc governs it   | [`architecture`](.claude/rules/architecture.md)                                                                                                                                                                                                     |
| Any `.ts` / `.vue`                       | [`code-style`](.claude/rules/code-style.md), [`FE-formatting`](.claude/rules/FE-formatting.md), [`animations`](.claude/rules/animations.md), [`safari-gotchas`](.claude/rules/safari-gotchas.md) — comments are the golden rule above, not this row |
| A `.vue` file                            | [`vue-templates`](.claude/rules/vue-templates.md), [`vue-script-order`](.claude/rules/vue-script-order.md), [`vue-props`](.claude/rules/vue-props.md), [`css`](.claude/rules/css.md), [`theming`](.claude/rules/theming.md)                         |
| Copy, locales                            | [`i18n`](.claude/rules/i18n.md)                                                                                                                                                                                                                     |
| `src/api/`, server data & caching        | [`server-state`](.claude/rules/server-state.md)                                                                                                                                                                                                     |
| `src/composables/`                       | [`composables`](.claude/rules/composables.md)                                                                                                                                                                                                       |
| `src/views/`                             | [`skeleton-loading`](.claude/rules/skeleton-loading.md), [`study-session-architecture`](.claude/rules/study-session-architecture.md)                                                                                                                |
| `src/sfx/`                               | [`sfx`](.claude/rules/sfx.md)                                                                                                                                                                                                                       |
| `supabase/` — migrations, RLS, functions | [`supabase`](.claude/rules/supabase.md) — **never `supabase db reset`**, always `migration up`                                                                                                                                                      |
| `tests/`, `ios/App/AppTests/`            | [`test-authoring`](.claude/rules/test-authoring.md) (Swift: its [`ios`](.claude/rules/test-authoring/ios.md) spoke) — once the work under test is done                                                                                              |
| Code lookups, the quality-delta gate     | [`ripwire`](.claude/knowledge/ripwire.md) — read by name; it doesn't auto-load                                                                                                                                                                      |
| Skills and agents                        | [`skill-authoring`](.claude/rules/skill-authoring.md)                                                                                                                                                                                               |
| Tickets — "cut a ticket", "file that"    | [`ticket-authoring`](.claude/rules/ticket-authoring.md) + [`task-board-schema`](.claude/rules/task-board-schema.md) — read by name; they don't auto-load                                                                                            |

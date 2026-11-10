# Pages

The body shape of each planning page. A page whose body lacks these sections is **old shape**
(→ [`SKILL.md`](./SKILL.md) § Assess). Fields live in
[`task-board-schema`](../../rules/task-board-schema.md).

## Writing on every page

- **Open each page in epic terms,** before any system term.
  - Bad: `Frame turns the answer of the Layout Context into frame flags.`
  - Good: `Frame tells the styles which layout the screen is in and how much room the header, the
dock and the safe areas take.`
- **Every term has an `Accepted` row in the Glossary database,** and every page uses it unchanged.
  A page defines no term; its `Glossary` relation lists the terms it uses.
- **Every reference to another Notion page is a page mention in the sentence,** never an inline
  link on words. The mention prints the page's title, so it stands where the page's name would:
  `Waiting on <mention DEC>`, `Waiting on <mention spike>`; a scope's mention is its name.
  - Bad: `The [Dock](…) draws the keys.`
  - Good: `The <mention Dock> draws the keys.`
- **A glossary term mentions its Glossary row** at its first use on the page.
- **One sentence holds one claim,** at most 25 words, in active voice and simple tense.
- **Name the subject.** A sentence never opens on `it`, `this` or `they`; it names the part, or
  mentions its page.
- **An exclusive claim is two sentences:** what the part does, then that nothing else does it.
  `Only` never opens a sentence, and anywhere else it sits right before the word it limits.
  - Bad: `Only it keeps one call per panel.`
  - Good: `The <mention Panel host> makes one call per panel. No other part makes that call.`
- **No open question on a page.** It is a Decisions row; the page links the row at the claim it
  blocks.
- **Mock values live only in the epic's `## Mock` → `### Values`** — pixel sizes, inks, durations.
- **No planning page quotes user-facing copy;** strings are settled when tickets are cut.
- **Inline code is gray** — `<span color="gray">`…`</span>` — never Notion's default red. Fenced
  code blocks stay as they are.
- **These rules bind the text a write adds or changes, never the lines around it.** A settled line
  that breaks one stays as it is (→ [`SKILL.md`](./SKILL.md) § Change and staleness); only a
  missing section makes a page old shape.

## Glossary term

The app's terms live in one database that no epic owns.

- **`Term`** is the word as pages and copy use it; **`Meaning`** is one line, variants included.
- **One thing gets one term.** A variant is part of its meaning, never a new term.
- **No two terms a reader could swap.** A family of compounds around one word is fine.
  - Bad: `measurer` next to `Measurement`.
  - Good: `dock lane`, `dock key` and `dock popover` side by side.
- **`Aliases`** records every other name for exactly the same thing — a prose word, an old term or
  a code identifier — so a sweep can find it and put the term in its place.
- **No page and no `Meaning` uses an alias;** it uses the `Term`.
- **An alias names the whole thing, never a part, kind, state or neighbour of it.**
  - Bad: `--header-height` under `frame regions`; `open Duo` under `the Duo`.
  - Good: `--content-padding` under `content padding`.
- **An alias appears under only one term.**
- **A renamed term keeps its old name as an alias.**
- **A code identifier is never a term.**

## Shape

`Shape` is a section of the epic's page, not a page of its own.

- **`## Shape` sits after `## Mock`:** a few bold-led paragraphs, in epic terms, on how
  the whole feature hangs together.
- **It never lists the parts.** No paragraph per scope and no link to one; the epic's `Scopes` tab
  lists them.
- **Every change to it is a Notion suggested edit,** the first draft included. Accepting it is the
  approval, so it has no status.

## Outline stub

A `Draft` or `Queued` scope holds only its name, as the title, and its domain statement, as the
body. Nothing else is written on it until it is the active scope.

- **The domain statement is two to four sentences in epic terms:** what the part is for a member,
  what it owns, and what it leaves to a neighbour. No file, no export, no type, no decision.
  - Bad: `Exposes useLayoutMode() and writes data-layout on <html> from a ResizeObserver.`
  - Good: `Layout mode decides which of the three layouts the screen is in. It owns the width at
which the layout changes. Each part that draws inside a layout reads it; none decides it.`
- **Its first part pass keeps the statement as its summary input** and replaces the body with the
  scope skeleton below.

## Scope

A scope is read by planners — the user, `/spec`'s passes and `ticket-author` — never by a builder,
who reads its ticket. [Screen modes](https://app.notion.com/p/4110953c224c8125b968c70be3848132) is
the reference page; match it. Every scope has this skeleton, in this order, and `## Contract` is its
one heading.

1. **Summary** — at most two sentences, no heading: what the part does for a member, then what it
   sets, with the decision that set its shape cited.
2. **`Today`** — a closed toggle in body text, as on a decision: what exists today that this part
   changes. Facts only, each one from the code, the epic or a decision.
3. **`## Contract`** — one closed toggle per export: its title is the signature in code, a colon,
   and one line on what a caller uses it for. Inside the toggle, one to-do item per rule, in the
   form _when …, …_, each one a test the builder can write. An Open decision or an open Spike ends
   the rule it blocks as `Waiting on <mention>` of the decision or the spike.
4. **`Types and fields`** — the last closed toggle under the Contract: one `ts` block of the types
   and signatures, each field's meaning a `//` comment on its line. A ticket that copies the types
   drops the comments.
5. **`Build notes`** — a closed toggle after `Types and fields`, only when the scope has any: one
   bullet per Internal question, the question then the writer's pick (`… → pick: …`). It is input to
   tickets and `/groom`, never a gate item; a bullet that changes the contract has failed the contract
   test (→ [`SKILL.md`](./SKILL.md) § The layers) and is a decision instead.
6. **File map** — a `txt` tree, no heading, the last thing on the page: the files the part touches.
   Each line is `+` (creates), `~` (changes) or `−` (removes), then what changes in at most twelve
   words. A file has a `+` line on one scope, the scope that creates it.

- **No subheading, table, boundary or ownership sentence, example, term definition or design note**
  outside `Build notes`. The second sentence of an exclusive claim is the one exception: a rule may
  say that no other part does what it states.
- **A decided outcome lives on its decision.** The scope's `Decisions` relation holds it, and a
  rule that only restates it is cut. What the decision changes in an export, a type or a file stays
  on the scope.
- **A rule states an outcome, never its reason;** a consequence of another rule is not a rule.
- **A fact with no trigger is a plain sentence, not a forced "when".** A rule that repeats its own
  heading, or tells a builder which file to edit, is cut.
  - Bad: `When the header takes its height, --header-height gives it.`
  - Good: `The header's height is --header-height.`
- **A part with no export of its own** (a layout, a set of styles) titles each toggle with the file
  or attribute in code, a colon, and what it places or exposes.
- **A build note is a direct write that keeps `Status`.**
- **Only a change to the Contract is a suggested edit that returns the scope to `Open`;** a change
  to the summary, `Today` or the file map is a direct write that keeps `Status`.
- **Writing a `Decided` decision's outcome into a contract is a direct write that keeps `Status`.**
- **A `Decided` or later scope is the source of truth;** a page that contradicts it is fixed, never
  the scope.

## Decision

A decision is a Product or System question that passes the contract test (→
[`SKILL.md`](./SKILL.md) § The layers), never an Internal one and never about how the plan is cut;
that question goes to the gate in chat. A decision reads on its own: a reader who has never opened the code or the scopes can make it.

- **The title is `place · what varies`** — where a member meets the choice, then the thing that
  changes, in plain words, no question mark. The question under it carries the detail.
  - Bad: `Show the dock while decks load, or hold it until ready`
  - Good: `Dashboard dock · while decks load`
- **No code name without its plain meaning beside it** — a store, a composable, a CSS variable.

The body, in this order:

1. **The question** — root prose, no heading: one sentence ending in `?`, with every concrete value.
2. **`Today`** — a closed toggle in body text (`<toggle>Today`), not a heading: what exists and what
   works, then what a member sees break or what the epic leaves open. Facts only, each one from the
   code, the epic or a scope.
   - **A fact about a part comes from that part's own scope,** read in full, never from a scope
     that only reads it.
   - **When two scopes state one fact differently, the fact isn't written.** The disagreement is
     the finding (→ [`SKILL.md`](./SKILL.md) § Route every finding).
3. **`### Options`** — one closed toggle per realistic option (`<toggle>`): its title is the option
   in bold, a few words; inside, what it means, what it costs, what it changes. Two or three
   options; a verify-first question lists what each result would lead to.
4. **`### Decision`** — prefilled with the recommendation: the pick, then the one reason the other
   options lack. `Status = Decided` means the user accepted the text as it stands. A decision that
   rules something out says what the build must not add.

**A change to the `### Decision` section is a Notion suggested edit** (`notion-create-suggested-edit`,
one per changed passage), never a direct write, and sets `Status = Open` in the same step. The user
sees the old text struck through beside the new, and accepting collapses it to the new.

- **Any other body change is a direct write that keeps `Status`** — `Today`, the options, wording.
- **A row's first draft is written directly.**
- **A `Decided` or later row is the source of truth;** a page that contradicts it is fixed, never
  the row.

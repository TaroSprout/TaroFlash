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
- **Every reference to another page is an inline link on words in the sentence,** never a Notion
  mention, which prints the page's title as a chip. A decision links a short word
  (`[decided](…)`, `Waiting on [a decision](…)`, `Waiting on [a spike](…)`); a scope links its own name.
  - Bad: `It does not draw the keys (<mention Dock>).`
  - Good: `The [Dock](…) draws the keys.`
- **A glossary term links to its Glossary row** at its first use on the page.
- **One sentence holds one claim,** at most 25 words, in active voice and simple tense.
- **No open question on a page.** It is a Decisions row; the page links the row at the claim it
  blocks.
- **Mock values stay in the epic** — pixel sizes, inks, durations.
- **Inline code is gray** — `<span color="gray">`…`</span>` — never Notion's default red. Fenced
  code blocks stay as they are.

## Glossary term

The app's terms live in one database that no epic owns.

- **`Term`** is the word as pages and copy use it; **`Meaning`** is one line, variants included.
- **One thing gets one term.** A variant is part of its meaning, never a new term.
- **No two terms a reader could swap**, and an alias is never a term of its own. A family of
  compounds around one word is fine.
  - Bad: `measurer` next to `Measurement`.
  - Good: `dock lane`, `dock key` and `dock popover` side by side.
- **`Aliases`** lists the other words pages or code use for the same thing, so a reviewer can find
  and replace them.

## Architecture

- **The body is `# Ideal shape` only** — prose, one bold-led paragraph per part, in epic terms. Each
  paragraph links the part's scope.
- **Never add an inline view of Scopes or Decisions to the body.** The page layout shows the
  `Scopes` and `Decisions` relations as their own tabs.

## Spec

1. **`# Build plan`** — one numbered line per slice: what a member can do once it ships, then the
   scopes it needs, linked. Slice 1 is the tracer path.
2. **`# Scopes`** — an inline linked view of Scopes, filtered on `Spec` to this page and sorted by
   `Order`.

## Scope

A scope is read by planners — the user, `/spec`'s passes and `ticket-author` — never by a builder,
who reads its ticket. [Dock contract](https://app.notion.com/p/40f0953c224c81309d65d0ce7665680c) is
the reference page; match it.

1. **Summary** — one sentence, no heading: what the part does for a member, then the decision that
   set its shape, cited.
2. **Boundary** — one sentence, no heading: the neighbouring work a reader could wrongly put here,
   each with the scope or page that owns it linked. An ownership line is never a rule. The `Reads` and `Read by` relations carry the rest.
3. **File map** — a `txt` tree, no heading, of the files the part touches. Each line is `+` (creates), `~`
   (changes) or `−` (removes), then what changes in at most twelve words. Only this scope has a `+`
   line for a file.
4. **`## Contract`** — one `###` per export, named in plain words. Under it, the signature in code
   on its own line, then a collapsed toggle whose title is one line on what a caller uses it for.
   Inside the toggle, one to-do item per rule, in the form _when …, …_, each one a test the builder
   can write. An Open decision or an open Spike ends the rule it blocks as `Waiting on [a decision](…)`
   or `Waiting on [a spike](…)`.
5. **`## Types and fields`** — a toggle heading at the page's level 2, after the Contract: the types
   and a table of field meanings. Code comments stay out of the types.

- **No example, no term definitions, no neighbour table, no design notes.**
- **A rule states an outcome, never its reason;** a consequence of another rule is not a rule.
- **A fact with no trigger is a plain sentence, not a forced "when".** A rule that repeats its own
  heading, or tells a builder which file to edit, is cut.
  - Bad: `When the header takes its height, --header-height gives it.`
  - Good: `The header's height is --header-height.`
- **A part with no export of its own** (a layout, a set of styles) names each `###` for what it
  places or exposes, with the file or attribute in code on the line below.
- A Draft stub holds its summary, then each rule already known as a bullet, until its first part
  pass.

## Decision

A decision is about the product or the build, never about how the plan is cut; that question goes
to the gate in chat. A decision reads on its own: a reader who has never opened the code or the scopes can make it.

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
3. **`### Options`** — one closed toggle per realistic option (`<toggle>`): its title is the option
   in bold, a few words; inside, what it means, what it costs, what it changes. Two or three
   options; a verify-first question lists what each result would lead to.
4. **`### Decision`** — prefilled with the recommendation: the pick, then the one reason the other
   options lack. `Status = Decided` means the user accepted the text as it stands. A decision that
   rules something out says what the build must not add.

**Every change to a written body is a Notion suggested edit** (`notion-create-suggested-edit`, one
per changed passage), never a direct write, and sets `Status = Open` in the same step. The user sees
the old text struck through beside the new, and accepting collapses it to the new. A row's first
draft is written directly.

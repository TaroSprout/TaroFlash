# Pages

The body shape of each planning page. A page whose body lacks these sections is **old shape**
(→ [`SKILL.md`](./SKILL.md) § Assess). Fields live in
[`task-board-schema`](../../rules/task-board-schema.md).

## Writing on every page

- **Open each page in epic terms,** before any system term.
  - Bad: `Frame turns the answer of the Layout Context into frame flags.`
  - Good: `Frame tells the styles which layout the screen is in and how much room the header, the
dock and the safe areas take.`
- **Every term is in the epic's glossary,** and every page uses it unchanged. A new term goes to the
  glossary first.
- **One sentence holds one claim,** at most 25 words, in active voice and simple tense.
- **A neighbour is a Notion mention,** never a name in brackets.
- **No open question on a page.** It is a Decisions row; the page links the row at the claim it
  blocks.
- **Mock values stay in the epic** — pixel sizes, inks, durations.

## Epic

The epic's own template holds the product. `/plan` adds one section:

- **`# Glossary`** — one bullet per term: the term, its plain meaning, its variants. No two terms
  share a head word.

## Architecture

- **The body is `# Ideal shape` only** — prose, one bold-led paragraph per part, in epic terms. Each
  paragraph names the part's scope by mention.
- **Never add an inline view of Scopes or Decisions to the body.** The page layout shows the
  `Scopes` and `Decisions` relations as their own tabs.

## Spec

1. **`# Build plan`** — one numbered line per slice: what a member can do once it ships, then the
   scopes it needs by mention. Slice 1 is the tracer path.
2. **`# Scopes`** — an inline linked view of Scopes, filtered on `Spec` to this page and sorted by
   `Order`.

## Scope

What neighbours read comes first; the design notes come last, collapsed.

1. **`### Owns`** — one or two sentences in epic terms: what a member gets from this part, then what
   the part does.
2. **`### Does not own`** — one bullet per neighbouring responsibility: the responsibility, the scope
   that owns it, and the reason when the boundary is not obvious.
3. **`### Reads`** — one bullet per scope in `Reads`: the mention, then the exact value read.
4. **`### Exposes`** — one line of context, then a `ts` block typing only what crosses the boundary.
   The scope that produces a value holds its type. No value from a mock.
5. **`### Guarantees`** — the rules a neighbour builds on, one bullet each, each one testable from
   outside the part.
6. **`### Home`** — the folder or files this part creates. Only this scope claims them.
7. **`### Design notes`** — a collapsed toggle: the current shape with `file:line`, the right shape,
   and the reason for each difference. `/groom` starts from it; neighbours never read it.

A Draft stub holds only **Owns** until its first part pass.

## Decision

A decision is about the product or the build, never about how the plan is cut; that question goes
to the gate in chat. A decision reads on its own: a reader who has never opened the code or the scopes can make it.

- **The title names the choice as its options,** in plain words, no question mark.
  - Bad: `Overlay stack store: keep, extend or replace`
  - Good: `Grow today's dialog stack into the one layer stack, or build a new one`
- **No code name without its plain meaning beside it** — a store, a composable, a CSS variable.

The body holds four sections, in this order:

1. **`### Question`** — one sentence ending in `?`, with every concrete value.
2. **`### Today`** — what exists and what works, then what a member sees break or what the epic
   leaves open. Facts only, each one from the code, the epic or a scope.
3. **`### Options`** — one bullet per realistic option: what it means, what it costs, what it
   changes. Two or three options; a verify-first question lists what each result would lead to.
4. **`### Decision`** — prefilled with the recommendation: the pick, then the one reason the other
   options lack. `Status = Decided` means the user accepted the text as it stands. A decision that
   rules something out says what the build must not add.

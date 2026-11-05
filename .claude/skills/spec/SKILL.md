---
name: spec
description: >-
  Turns an epic into a spec its tickets can be built against in parallel: what a member sees in each
  state, the mechanisms that produce it, the contracts where they meet, and where each part lives in
  this codebase. Reads the epic, its linked architecture if one exists, and the real code, writes the
  spec to a Specs page in Notion with one related Scopes row per mechanism, and walks it through three gates — outline, direction,
  decisions — with blind subagents testing the page before each later gate, so the user only answers
  the decisions that are theirs. Stops when the user approves the page; it cuts no tickets, `/groom`
  takes it from there. Read-only on source. Trigger on `/spec`, "spec this epic", "spec the build",
  "how does this get built". `/architect` designs the ideal shape laundered of the codebase; `/spec`
  wins whenever the question is how the build lands in this codebase. `/spec-old` is the superseded
  flow and never wins a spec request.
argument-hint: '[<epic URL or ID> | <free-text target>]'
arguments:
  - name: '[target]'
    description: An Epic Board URL or ID, or free text naming what to spec. Omit to be asked.
allowed-tools: Read, Grep, Glob, Bash, Agent, mcp__notion__notion-fetch, mcp__notion__notion-search, mcp__notion__notion-query-data-sources, mcp__notion__notion-get-comments, mcp__notion__notion-create-pages, mcp__notion__notion-update-page, mcp__notion__notion-create-view
lastUpdated: 2026-11-05T00:00:00Z
---

# Spec

A spec is the contract layer between an epic and its tickets. It is done when **tickets built
separately, by different agents, fit together, and every behaviour a member sees traces to the part
that produces it.** The spec agent writes; the user decides; blind subagents test the page the way a
groomer and a builder will read it.

```
read → page skeleton → ⛔ gate 1: outline
     → direction draft → tracer → ⛔ gate 2: direction
     → full draft → blind groomer + collision check → ⛔ gate 3: decisions ⟲ patch + re-test
     → ⛔ user approves → stop
```

## Args

- **Epic URL or ID** → fetch it, follow its `Architecture` relation if set, and spec that epic.
- **Free text** → find the matching epic on the Epic Board; spec the text alone only when the user
  confirms there is no epic.
- **Nothing** → ask what to spec.

Echo the resolved epic, its architecture (or none) and any existing spec in one line first.

## What the spec owns

- **The spec decides what crosses a ticket boundary or what a member would notice;** everything
  inside one ticket is `/groom`'s.
  - Bad: which hook runs the measurer, where a probe element is attached, a framework API.
  - Good: the resolver's input and output types, the states the header can be in, which file is the
    resolver's home.
- **A fork reaches the user only when a member would notice it or a seam changes with it;** any other
  fork is settled in the draft or left to `/groom`.
  - Bad: `Who works out the shared values: the stylesheet from the marks, or script?`
  - Good: `When Safari's bar moves, do the page margins follow at once, or a frame later?`

## The page

One page in the Specs data source plus one row per mechanism in the Scopes data source
(→ [`task-board-schema`](../../rules/task-board-schema.md)). The spec page has `Status = Draft`,
`Epic` and `Architecture` set; an epic that already has a spec gets that page and its scopes worked,
never a second spec. The spec page has exactly five `#` sections, in this order, and nothing else —
no overview, scope, build order, changes log or tests. "The page" below means the spec page and its
scopes together.

### Glossary

- One bullet per term the spec introduces or inherits from the epic: the term, its plain meaning, its
  variants.
- **No two terms collide** — none shares a head word with another or reads as it.
  - Bad: `side keys` (the keys beside the main action) next to `side dock`.
  - Good: `content padding` next to `dock lane`.
- **One thing gets one term;** its variants are a property of it (`the dock lane: the app's own or
the OS's`), never new compound names.
- Every other section uses glossary terms only; a term used before it is in the glossary is a defect.

### Behaviour

- One collapsed `##` toggle per surface a member sees (a screen, the header, the dock), each listing
  the states a member can tell apart and what they see in each.
- **Every row names the mechanism that produces it**, so coverage is read off the page.
- **A state is named by its inputs** (the layout mode, the dock lane, a mode switching on), never by
  device.
  - Bad: `On the iPhone in portrait the back key sits at the row's left.`
  - Good: a row `Bottom dock | in the header, at the row's left`.
- **What a member sees quotes or follows an epic line;** a cell the epic doesn't settle is `?`, never
  a guess.
- **Mock values stay in the epic** — pixel sizes, inks, a device's camera offset.
- **A table only when what a member sees changes along two or more inputs at once;** one input is a
  bullet per state.
  - Bad: a two-row table of motion tier → glass or solid.
  - Good: the header's leaf and back key across four layouts, with `With a top status bar` as a
    column; the dock surface as one line, `glass at the full motion tier unless Reduce Transparency
is on, else solid`.
- **Rows are the states a member can tell apart; a flag that only modifies them is a column**, and
  the line above the table names each axis.
- **Every column is a question the epic or the user can answer, in product words;** a column left
  for the user says in the line above what kind of value it takes (`With a top status bar: what
changes from the row, or "no change".`).

### Seam map

- One line per connection, `producer → consumer: what passes`, in glossary terms.
  - Good: `Layout Context → Frame: layout mode, dock lane, top status bar`.
- **The producer owns the contract;** its scope holds the types.
- A mechanism no line reaches, or that reaches nothing, is a shape to challenge.

### Mechanisms

- **The section holds only the inline linked view of Scopes** filtered to this spec and sorted by
  `Order`; nothing about a mechanism is written on the spec page itself.
- **Each mechanism is one Scopes row**: `Name` its mechanism name, `Spec` this page, `Order` its
  position, `Status` the spec's.
- A split, merge or rename edits the Scopes rows — a merged-away scope is set `Superseded`, never
  deleted.

Each scope's page body holds:

- **How it works** — one paragraph of at most five sentences: its parts, what each one knows, who
  feeds whom, what happens when it fails. A `Runtimes` list only where the runtimes (browser,
  installed web app, iOS app) differ. A paragraph over budget has the wrong shape — split the
  mechanism or cut what Behaviour or the epic already says, never write it longer.
- **Contract** — a `ts` block typing what it exposes across its seams, and nothing internal.
- **Open questions inline**, at the claim they block, never in a section of their own.

Rules on mechanisms:

- **A mechanism is how part of the build works**, never a product area or a file; it earns a scope
  when it serves more than one surface or is a seam of its own, else it folds into the one it serves.
- **Name it for what it is** (`Layout Context`, `Dismiss and focus`), never for what its code does
  (`Reading the frame`).
- **A mechanism never restates the epic or Behaviour.** It states the model they leave open; what a
  member sees — key sizes, sounds, a surface's look — lives in Behaviour and the mechanism names it.
  - Bad: the Dock scope's How it works repeating the epic's key sizes, sounds and glass-or-solid rule.
  - Good: the Dock's How it works naming what it reads, why its height never changes, and how its
    keys change, with the surface left to Behaviour's dock toggle.
- **Push for cohesion** — a core mechanism lives in one place and branches only at its seam (a
  per-runtime source, an adapter).
- **Name a precedent only when it is the shape the mechanism copies** (`shaped like
stores/motion.ts`).
- **A boundary line carries its reason** from the epic or the platform, or it is cut.
  - Bad: `The welcome and legal pages stay outside it.`
  - Good: `The welcome and legal pages stay outside it: they have no header or dock, and span the
window.`

### Footprint

- One `txt` tree for the whole build; each line is `+` (defines a part), `~` (changes to use it) or
  `−` (removed), then the mechanism it belongs to in brackets, then what changes in at most six words.
  - Good: `├─ resolve.ts   +  [Dock contract]  the resolver, a pure function`.
- **Every part has exactly one `+` home;** a `~` line never stands without the `+` it uses.
- **A file two mechanisms both claim is a collision**, resolved before gate 3 or put in its queue.

## Gates

What the page holds when each gate opens:

| Section    | Gate 1: outline                      | Gate 2: direction                             | Gate 3: decisions                      |
| ---------- | ------------------------------------ | --------------------------------------------- | -------------------------------------- |
| Glossary   | Complete                             | New terms added                               | New terms added                        |
| Behaviour  | Surface toggles, empty               | Each surface's states named, mechanism tagged | Every cell filled or `?`               |
| Seam map   | Empty                                | Every connection                              | Changed only if the wiring moved       |
| Mechanisms | Scopes, one line on what each serves | How it works                                  | Contracts typed, open questions inline |
| Footprint  | Empty                                | `+` lines only                                | Full                                   |

- **Each gate's reply holds only what the user decides there**, each item with its recommendation
  first and the alternative after, numbered so the user can answer by number.
  - Gate 1: the mechanisms (what each serves), two or three name options per mechanism and per term,
    and any epic section no mechanism serves.
  - Gate 2: the shape challenges (a mechanism that shouldn't exist as drawn, with its ideal shape),
    the two or three biggest forks, and what the tracer found that the draft could not settle.
  - Gate 3: the decision queue — every `?` cell, every open question, every collision left.
- **A gate's reply names every call the draft made that is not quoted from the epic**, so the user
  can find each one.
- **Gate 2 is one review of the whole skeleton**, never a mechanism at a time.
- **Re-read the comments on the spec page and every scope, resolved ones included, after every
  write** — the user answers there as well as in chat.

## Loop

1. **Read** the epic, its architecture, the project rules the build will touch (`.claude/rules/`),
   and the code it lands in, enough to know its seams and the shapes it copies. A large read may fan
   out to `Explore` agents; the synthesis stays here.
   - **Resuming.** When the epic already has a spec, fetch it, its scopes (query Scopes on `Spec`)
     and their comments, find the gate by what they hold (the Gates table), report that in one line,
     and resume there.
2. **Write the gate 1 page** — create the spec page, one Scopes row per mechanism, and the linked
   view, and fill them to the Gates table's gate 1 column.
   Every section of the epic's decisions maps to at least one mechanism or surface first. Stop at
   gate 1.
3. **Write the direction draft** to the gate 2 column, run the tracer
   (→ [`blind-checks`](./blind-checks.md)), fold in what the epic or code settles, and stop at gate 2.
4. **Write the full draft** to the gate 3 column, run the blind groomer and the collision check
   together, fold in what the epic or code settles, and stop at gate 3 with the queue.
5. **Route every piece of feedback by what it changes**, and name the route in the reply so the user
   can overrule it:
   - **The pieces change** (a split, merge, rename, new or renamed term) → back to gate 1; wiring that
     still applies is kept, then direction is redone for what moved.
   - **The wiring changes** (how a mechanism works, a seam) → that mechanism's direction is redrafted
     and re-traced, back to gate 2; mechanisms it doesn't touch keep their full draft.
   - **A decision is answered** (a fork picked, a `?` filled) → patch the page, re-run the blind
     groomer and collision check on the mechanisms the patch touched, and reopen gate 3 with what is
     left.
6. **Edit the epic or the architecture when the spec bends it** — a decision that contradicts one of
   their lines gets that line named in the reply and rewritten only after the user says yes; a rename
   sweeps both in the same pass.
7. **Stop when the queue is empty and the user approves.** Set `Status = Approved` only on their
   word.

## Sources

The shared principles are [`authoring`](../../rules/authoring.md)'s; these are the spec's own.

- **Say each fact once on the page;** a fact two sections need lives in one and the other names it.
- **A product example quotes an epic line**, checked before it is used, never paraphrased from memory.
- **Today's code shows seams, never reasons** — a reason to keep a shape comes from the epic or the
  platform, never from code the build may replace.
- **Mark `⚠️ unverified` only where the answer would change a seam or a behaviour**, at the claim.

## Notion mechanics

- **Escape a leading `N.` in a toggle title** (`1\. Layout Context`) — unescaped, Notion reads it as a
  numbered list and leaves the heading empty.
- **Tag every fence** — `txt` for the footprint, `ts` for a contract; an untagged fence lands as
  JavaScript.
- **Edit with `update_content`** against the fetched text; `replace_content` only when the user asked
  for a rewrite. Fetch first: the stored form turns backticks into `<code>`.

## Guardrails

- **Read-only on source.** Never edit, format, test, commit or open a PR against the codebase.
- **No tickets.** `/spec` never cuts, groups or sequences tickets; `/groom` does.
- **No build order.** Sequencing comes from ticket dependencies, later.
- **No writes outside the spec page and its scopes the user didn't choose** — the epic, the
  architecture and any other Notion page change only on the user's word.

## When NOT to invoke

- The shape itself is unsettled — run `/architect` first.
- A single-file change — build it.
- User-invoked only.

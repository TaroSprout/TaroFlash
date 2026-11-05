---
name: spec-old
description: >-
  The previous /spec flow, kept for reference: works an epic's spec out one mechanism at a time,
  writing each mechanism's draft to its own Scopes row under a Specs page and revising it from review. Superseded by `/spec`,
  which wins every spec request. Trigger only on `/spec-old`.
argument-hint: '[<epic URL or ID> | <free-text target>]'
arguments:
  - name: '[target]'
    description: An Epic Board URL or ID, or free text naming what to spec. Omit to be asked.
allowed-tools: Read, Grep, Glob, Bash, Agent, mcp__notion__notion-fetch, mcp__notion__notion-search, mcp__notion__notion-query-data-sources, mcp__notion__notion-get-comments, mcp__notion__notion-create-pages, mcp__notion__notion-update-page, mcp__notion__notion-create-view
lastUpdated: 2026-11-05T00:00:00Z
---

# Spec (old)

A spec answers the question a builder and a groomer both need before any ticket exists: **what is
this build made of, and how does each piece work in this codebase?** It sits between the epic (what
the product does) and its architecture (the ideal shape) on one side, and `/groom`'s tickets on the
other.

```
resolve target → read epic + architecture + code → ⛔ propose mechanisms → ⛔ names → ⛔ terms
  → create Specs page + Scopes rows → ⟲ one mechanism at a time (write recommended draft → ⛔ user reviews → revise)
  → ⛔ user approves → stop
```

## Args

- **Epic URL or ID** → fetch it, follow its `Architecture` relation if set, and spec that epic.
- **Free text** → find the matching epic on the Epic Board; spec the text alone only when the user
  confirms there is no epic.
- **Nothing** → ask what to spec.

Echo the resolved epic, its architecture (or none) and any existing spec in one line first.

## The page

- One page in the Specs data source (→ [`task-board-schema`](../../rules/task-board-schema.md)),
  `Status = Draft`, with `Epic` and `Architecture` set. An epic that already has a spec gets that page
  worked, never a second one.
- **Each mechanism is one row in the Scopes data source**: `Name` its mechanism name, `Spec` the
  spec page, `Order` its position, `Status` the spec's; its draft is that row's page body.
- **The spec page holds only the inline linked view of Scopes** filtered to it and sorted by `Order`.
  No confidence labels, build order, app-wide rules, changes log, tests, or overview above it.
- A merged-away mechanism's scope is set `Superseded`, never deleted.

## Mechanisms

- **A mechanism is how part of the build works**, not a product area of the epic and not a file.
  Organizing by mechanism is what removes the overlap: one mechanism serves several product areas.
- **Name it for what it is** (`Layout Context`, `Dismiss and focus`), never for what its code does
  (`Reading the frame`, `Publishing to the root`).
- A mechanism earns its own heading when it serves more than one part of the epic or is a seam of its
  own; otherwise it folds into the mechanism it serves.
- An unworked mechanism is at most three sentences saying how it works.
- **A worked mechanism has a budget:** a worked use of at most three sentences, at most three
  one-sentence bullets per section, and tree notes of at most six words. A draft over budget has the
  wrong shape — split the mechanism or cut what the epic already says, never write it longer.
  - Bad: a ~600-word Dock draft with six bullets on key styles, sounds, surface and back key, plus a
    four-bullet `When the keys change` section.
  - Good: the same Dock in ~150 words — a three-sentence use, three bullets, a tree.

## Inside a mechanism

- **Spec from the outside in.** A draft opens with one worked use from the consumer's side — a page
  declaring, a screen reading, a member pressing — end to end. A part the use never touches is cut;
  the use never grows to carry a part. Parts derived from inside first (layers, slots, flags) are the
  shape to challenge, not the starting point.
  - Bad: a contract drafted as its parts — declarations, layers, a resolver — that leaves the reader
    asking where a page declares and how its live data reaches the dock.
  - Good: the deck page declaring its dock and bulk select covering it, then the parts that use
    needed, and nothing the use never touched.
- **How the mechanism works opens its scope's body, with no sub-heading of its own.** The worked
  use, then the bullets on its inputs, method and triggers, come before any `###` section.
  - Bad: the App frame scope opening with `### How it works` → bullets.
  - Good: the App frame scope opening with the worked use and bullets → `### Where it lives`.
- **Any further section is chosen per mechanism, never applied as a template.** Pick from what has
  worked — `Runtimes` (browser, installed web app, iOS app), `Where it lives` (a small `+`/`~`/`−`
  tree) — and let the user merge or drop them in review. Start from none; a section is added only
  when an opening bullet can't hold it.
- **A mechanism never restates the epic.** It states the model the epic leaves open — parts, who
  feeds whom, what fails — and names the epic section for what a member sees.
  - Bad: the Dock repeating the epic's key sizes, sounds and glass-or-solid rule.
  - Good: `Its surface follows the epic's The glass surface.`, or nothing at all.
- **Every `Where it lives` tree names the file that defines each part (`+`).** Files that use the
  mechanism may follow as `~`, never on their own — a tree of call sites leaves the build to invent
  the mechanism's home.
- **The model, not the build.** A mechanism states its parts, what each one knows, who feeds whom,
  and what happens when it fails; where an element is attached, which hook or call site runs it, and
  which framework API it uses belong to `/groom`.
  - Bad: `It runs in <head>, before <body> exists, so the probe is attached under <html> and removed
once read; the context resolves in App.vue's onMounted beside theme.load().`
  - Good: `Before the app loads, a small script runs the same rule once, so the first frame already
shows the right form. If it has nothing to read, it writes nothing and the context sets the form
once the app starts.`
- **Name a precedent only when it is the shape the mechanism copies** (`shaped like stores/motion.ts`)
  — never to show that a neighbouring file or convention exists.
- **Mark `⚠️ unverified` only where the answer would change the model**, at the claim; an unknown
  about how a piece gets built is `/groom`'s.
- **Place the mechanism before drafting it.** Every draft's reply opens with one line naming what
  feeds the mechanism and what reads it.
- **Challenge the shape before the detail.** A placeholder's shape comes from the architecture and is
  not settled; before choosing its sections, test whether the mechanism should exist as drawn, and
  offer the ideal shape when it shouldn't.
- **A fork is the user's, and arrives with a recommendation.** When a mechanism could work two ways,
  the draft writes the recommended one and the reply names the other, with what each means for the
  product (how native it feels, what a member sees on failure), so the user can swap it in review —
  never the simpler one written silently.
- **Offer only forks a member would notice.** A fork with an obvious answer, or no difference in the
  product, is `/groom`'s.
  - Bad: `Who works out the shared values: the stylesheet from the marks, or script?`
  - Good: `When Safari's bar moves, do the page margins follow at once, or a frame later?`
- **A product example quotes an epic line**, checked before it is used, never paraphrased from memory.
- **Today's code shows seams, never reasons.** A reason to keep a shape comes from the epic or the
  platform, never from code the build may replace.
- **Open questions sit inline** in the section they block, never in a section of their own.
- **Push for cohesion.** A core mechanism lives in one place; its only branching point is its seam
  (a per-runtime source, an adapter). A tree scattered across `utils/`, `stores/` and `platform/` is a
  shape to challenge, with an ideal shape offered.
- **No code beyond the worked use.** Names, paths and mechanisms in plain words; the worked use may
  be a short sketch, and an interface or pseudocode lands only when the user asks for it.

### State tables

- **A table is the exception, earned only when the output changes along two or more inputs at once**
  so prose would repeat one sentence per combination; output that changes along one input is a
  bullet per state.
  - Bad: a two-row table of motion tier → glass or solid, or a table in every mechanism because one
    earned it.
  - Good: the header's leaf and back key across four layouts with a top-status-bar column; the dock
    surface as one line, `glass at the full motion tier unless Reduce Transparency is on, else solid`.
- **At most one table per mechanism.**
- **Each state is named by its inputs** (the frame flags, the layout mode), table or bullet, never by
  device. Mock values — pixel sizes, inks, a device's camera offset — stay in the epic.
  - Bad: `With the bottom dock the back key sits at the row's left, a 45px key on the TaroPhone
key's x, the arrow in cream ink (the iPhone in portrait).`
  - Good: a row `Bottom dock | centred in the header row | in the header, at the row's left`.
- **Rows are the states a member can tell apart; a flag that only modifies them is a column.** The
  line above the table names each axis.
  - Bad: one row per layout mode × dock lane × top status bar, the layout mode repeating down the
    first column with no reason shown.
  - Good: four rows (bottom dock, side dock in the app's own lane, side dock in the OS's lane,
    desktop), with `With a top status bar` as a column.
- **Every column is a question the epic or the user can answer, in product words.** A dimension
  nobody raised gets no column; a cell the epic doesn't settle is `?`, never a guess.
  - Bad: a `Band spans` column, its first value inferred from where the leaf sits.
  - Good: `Leaf`, `Back key`.
- **A column left for the user says what kind of value it takes**, in the line above the table.
  - Bad: `With a top status bar` over four `?` cells.
  - Good: `With a top status bar: what changes from the row, or "no change".`

## Loop

1. **Read.** The epic, its architecture, the project rules the build will touch
   (`.claude/rules/`), and the code it lands in, enough to know its seams and the shapes it copies. A
   large read may fan out to `Explore` agents; the synthesis stays here.
   - **Resuming.** When the epic already has a spec, query its scopes (Scopes on `Spec`) and read
     the comments on the spec page and every scope, resolved ones included, rerun step 2's coverage check against the page, report which mechanisms are worked,
     which are still placeholders and which epic sections no mechanism covers, and skip to step 6.
2. **Propose the mechanisms in chat** as a table — mechanism → what it serves — and stop. The user
   trims, merges and adds.
   - **Check coverage before proposing.** Every section of the epic's decisions maps to at least one
     row; a section with none is a missing mechanism.
3. **Propose names**, two or three options per mechanism with a pick first, and stop.
4. **Propose the terms**: every term the spec introduces or inherits from the epic, each with its
   plain meaning and two or three name options, a pick first, and stop. A term coined later passes
   the same step before it reaches the page.
   - **No two terms collide** — none shares a head word with another or reads as it.
     - Bad: `side keys` (the keys beside the main action) next to `side dock`.
     - Good: `content padding` next to `dock lane`.
   - **One thing gets one term.** Its variants are a property of it (`the dock lane: the app's own or
the OS's`), never new compound names.
5. **Create the page** with one Scopes row per agreed mechanism and the linked view on the spec page.
6. **Work one mechanism at a time**, in the order the user picks: choose its sections, write the
   recommended draft straight to its scope, then reply with what it decided, and wait for review.
   Revise from review the same way.
   - **Re-read the scope's and the spec page's comments after every write** — review lands there as
     well as in chat.
   - **Reshaping re-enters steps 2–3.** A split, merge or rename after the page exists is proposed as
     a mechanism table, then names, before the page changes.
   - **A decision that makes another mechanism stale** is named in one line and offered as the next
     one to work.
7. **Edit the epic or the architecture when the spec bends it** — a decision that contradicts one of
   their lines gets that line named in chat and rewritten only after the user says yes. A rename
   sweeps the epic and the architecture in the same pass.
8. **Stop when the user approves.** Set `Status = Approved` only on their word.

## Writing rules

The shared principles are [`authoring`](../../rules/authoring.md)'s; these are the spec's own.

- **Say each fact once on the page;** a fact two mechanisms need lives in one and the other names it.
  An open question counts: one asked in two mechanisms lives in the one it blocks.
- **One mechanism per edit.** A change another mechanism needs is proposed on its own, never folded
  into the mechanism being worked.
- **Fix the shape before adding detail.** When the user says a section is hard to read, propose a
  leaner structure in chat rather than trimming words.
- **Structure is agreed before it is written; content is written, then reviewed.** The mechanism
  table, names and terms are proposed in chat first; a mechanism's sections and content go straight
  to the page as the recommended draft.
- **The reply names what the draft decided** — every fork taken, with its alternative, and every call
  not quoted from the epic, so review can find each one.
- **A boundary line carries its reason** from the epic or the platform, or it is cut.
  - Bad: `The welcome and legal pages stay outside it.`
  - Good: `The welcome and legal pages stay outside it: they have no header or dock, and span the window.`

## Notion mechanics

- **Tag tree fences `txt`** — an untagged fence lands as JavaScript.
- **Edit with `update_content`** against the fetched text; `replace_content` only when the user asked
  for a rewrite. Fetch first: the stored form turns backticks into `<code>`.

## Guardrails

- **Read-only on source.** Never edit, format, test, commit or open a PR against the codebase.
- **No tickets.** `/spec` never cuts, groups or sequences tickets; `/groom` does.
- **No writes the user didn't choose** beyond a mechanism's draft — the spec's scopes, the epic,
  the architecture and any other Notion page change only on the user's word.
- **No build order.** Sequencing comes from ticket dependencies, later.

## When NOT to invoke

- The shape itself is unsettled — run `/architect` first.
- A single-file change — build it.
- User-invoked only.

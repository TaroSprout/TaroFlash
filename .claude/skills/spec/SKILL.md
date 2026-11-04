---
name: spec
description: >-
  Turns an epic into a spec of how it gets built: the mechanisms the build is made of, how each one
  works, and where each lives in this codebase. Reads the epic, its linked architecture if one exists,
  and the real code, then works the spec out with the user one mechanism at a time — proposing in chat,
  writing to a Specs page in Notion only once the user decides. Stops when the user approves the page;
  it cuts no tickets, `/groom` takes it from there. Read-only on source. Trigger on `/spec`, "spec this
  epic", "spec the build", "how does this get built". `/architect` designs the ideal shape laundered of
  the codebase; `/spec` wins whenever the question is how the build lands in this codebase.
argument-hint: '[<epic URL or ID> | <free-text target>]'
arguments:
  - name: '[target]'
    description: An Epic Board URL or ID, or free text naming what to spec. Omit to be asked.
allowed-tools: Read, Grep, Glob, Bash, Agent, mcp__notion__notion-fetch, mcp__notion__notion-search, mcp__notion__notion-query-data-sources, mcp__notion__notion-get-comments, mcp__notion__notion-create-pages, mcp__notion__notion-update-page
lastUpdated: 2026-11-04T00:00:00Z
---

# Spec

A spec answers the question a builder and a groomer both need before any ticket exists: **what is
this build made of, and how does each piece work in this codebase?** It sits between the epic (what
the product does) and its architecture (the ideal shape) on one side, and `/groom`'s tickets on the
other.

```
resolve target → read epic + architecture + code → ⛔ propose mechanisms → ⛔ names
  → create Specs page → ⟲ one mechanism at a time (propose in chat → ⛔ user decides → write)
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
- **The page holds the mechanisms and nothing else.** No scope, confidence labels, build order,
  app-wide rules, changes log, tests, or overview above them.
- Each mechanism is a collapsed `h2` toggle heading.

## Mechanisms

- **A mechanism is how part of the build works**, not a product area of the epic and not a file.
  Organizing by mechanism is what removes the overlap: one mechanism serves several product areas.
- **Name it for what it is** (`Layout Context`, `Dismiss and focus`), never for what its code does
  (`Reading the frame`, `Publishing to the root`).
- A mechanism earns its own heading when it serves more than one part of the epic or is a seam of its
  own; otherwise it folds into the mechanism it serves.
- An unworked mechanism is at most three sentences saying how it works.

## Inside a mechanism

- **Sections are chosen per mechanism with the user, never applied as a template.** Offer from what
  has worked — `How it works` (inputs, method, what triggers it), `Runtimes` (browser, installed web
  app, iOS app), `Where it lives` (a small `+`/`~`/`−` tree) — and let the user pick, merge or drop.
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
- **Place the mechanism before proposing it.** Every proposal opens with one line naming what feeds
  the mechanism and what reads it.
- **Challenge the shape before the detail.** A placeholder's shape comes from the architecture and is
  not settled; before choosing its sections, test whether the mechanism should exist as drawn, and
  offer the ideal shape when it shouldn't.
- **A fork is the user's.** When a mechanism could work two ways, propose both in chat with what each
  means for the product (how native it feels, what a member sees on failure) and let the user pick —
  never write the simpler one as a fact.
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
- **No code.** Names, paths and mechanisms in plain words; never signatures or snippets.

## Loop

1. **Read.** The epic, its architecture, the project rules the build will touch
   (`.claude/rules/`), and the code it lands in, enough to know its seams and the shapes it copies. A
   large read may fan out to `Explore` agents; the synthesis stays here.
   - **Resuming.** When the epic already has a spec, read the page's comments, resolved ones
     included, report which mechanisms are worked and which are still placeholders, and skip to step 5.
2. **Propose the mechanisms in chat** as a table — mechanism → what it serves — and stop. The user
   trims, merges and adds.
3. **Propose names**, two or three options per mechanism with a pick first, and stop.
4. **Create the page** with one toggle per agreed mechanism.
5. **Work one mechanism at a time**, in the order the user picks: propose its sections and a draft of
   their content together in chat, stop, write only what the user kept, and wait for review.
   - **Reshaping re-enters steps 2–3.** A split, merge or rename after the page exists is proposed as
     a mechanism table, then names, before the page changes.
   - **A decision that makes another mechanism stale** is named in one line and offered as the next
     one to work.
6. **Edit the epic or the architecture when the spec bends it** — a decision that contradicts one of
   their lines gets that line named in chat and rewritten only after the user says yes.
7. **Stop when the user approves.** Set `Status = Approved` only on their word.

## Writing rules

The shared principles are [`authoring`](../../rules/authoring.md)'s; these are the spec's own.

- **Say each fact once on the page;** a fact two mechanisms need lives in one and the other names it.
  An open question counts: one asked in two mechanisms lives in the one it blocks.
- **One mechanism per edit.** A change another mechanism needs is proposed on its own, never folded
  into the mechanism being worked.
- **Fix the shape before adding detail.** When the user says a section is hard to read, propose a
  leaner structure in chat rather than trimming words.
- **Never write before the user decides.** Every structure, name and section is proposed in chat
  first; the page only records what was chosen.
- **The write is the text shown in chat.** Anything added at write time is flagged in the reply as
  unreviewed.

## Notion mechanics

- **Escape a leading `N.` in a toggle title** (`1\. Layout Context`) — unescaped, Notion reads it as a
  numbered list and leaves the heading empty.
- **Tag tree fences `txt`** — an untagged fence lands as JavaScript.
- **Edit with `update_content`** against the fetched text; `replace_content` only when the user asked
  for a rewrite. Fetch first: the stored form turns backticks into `<code>`.

## Guardrails

- **Read-only on source.** Never edit, format, test, commit or open a PR against the codebase.
- **No tickets.** `/spec` never cuts, groups or sequences tickets; `/groom` does.
- **No writes the user didn't choose** — to the spec page, the epic, or any other Notion page.
- **No build order.** Sequencing comes from ticket dependencies, later.

## When NOT to invoke

- The shape itself is unsettled — run `/architect` first.
- A single-file change — build it.
- User-invoked only.

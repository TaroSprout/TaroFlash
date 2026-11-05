# Blind checks

The three subagents `/spec` runs against its own page. Each reads the spec the way someone without
this session will — so each gets the spec page URL (and, for the tracer, the epic URL) and nothing else:
no chat, no summary of the draft, no codebase.

## Dispatch

- **`general-purpose` agent, foreground** — its report is the very next thing the gate needs.
- **The blind groomer and the collision check go out in one message**, so they run together.
- **The brief is the template below with the URLs filled in**, never a summary of what the draft
  meant to say.
- **A finding the epic or the code settles is fixed on the page by the spec agent;** only the rest
  reaches the user's queue, with a recommendation.

## Tracer — before gate 2

> Fetch the epic at `<epic URL>`, the spec at `<spec URL>` and every scope its `Scopes` field lists
> from Notion. Read nothing else — not the codebase, not other pages. Report two lists, one line each, quoting the line you mean:
>
> - Every line in the epic's decisions that no Behaviour row or mechanism on the spec produces.
> - Every Behaviour row or mechanism on the spec that no epic line asks for.
>
> Report only; never edit either page.

## Blind groomer — before gate 3, and on every patch

> Fetch the spec at `<spec URL>` and every scope its `Scopes` field lists from Notion. Read nothing
> else — not the epic, not the codebase. You are cutting build tickets from these pages, one per part a single builder could finish alone.
> Report every decision you had to make up to cut them: a behaviour the page doesn't settle, a type
> or field a contract leaves out, a home the footprint doesn't give, a term the glossary doesn't
> define. One line each, naming the section or scope and quoting the line that left it open. Report
> only; never edit a page or cut a ticket.

On a patch, the brief adds: `Check only these scopes and the Behaviour rows tagged with them:
<names>.`

## Collision check — beside the blind groomer

> Fetch the spec at `<spec URL>` and every scope its `Scopes` field lists from Notion. Read nothing
> else. Two builders will work neighbouring scopes at the same time, each from its own scope page. Report every place they would collide: a
> file both claim in the Footprint, a value both write, a state both own, a seam whose two sides the
> page types differently. One line each, naming both scopes. Report only; never edit a page.

On a patch, the brief adds the same `Check only …` line as the blind groomer.

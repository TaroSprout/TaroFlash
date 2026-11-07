# Passes

Each pass fixes one failing check from [`SKILL.md`](./SKILL.md)'s layer table. The main session
dispatches its agents; the writer named in its section compares their reports and writes the result.

## Dispatch

- **Run every agent with `run_in_background`;** send independent passes in one message so they
  run together.
- **Every report agent writes its report to a file in the run folder** — `<pass>-<page ID>-current.md`,
  `-blind.md`, `-tracer.md`, `-check.md` — and returns only the path. Every brief below ends with
  that instruction.
- **A brief is the template below with the URLs and the path filled in,** never a summary of what a
  page meant to say.
- **A blind brief names every neighbour's contract by URL** — every scope in this scope's `Reads`
  and `Read by`, and every other scope of the architecture, a Draft stub included. A neighbour the
  brief leaves out is a seam the pass cannot see. The URLs come from `state.md`.
- **Current-shape agents are `general-purpose` on Sonnet.** Blind agents are `general-purpose` on
  Opus, told to use only the Notion fetch tool and no repository file.
- **The writer compares; no report agent sees the other's report.** The writer reads both reports
  and any old-shape content on the page.

## Import pass — any layer

Moves every open question written on a page into Decisions, so the gate and the staleness rules see
it. `decision-author` runs it, with no report agent.

1. **Query Decisions on `Epic` first;** a question an existing row already holds is not imported
   again.
2. **One Open row per question:** its gist as the title and its body in the [`pages`](./pages.md#decision) shape, `Level` from the skill's routing
   table, `Epic` set, `Affects scopes` set to every scope it would change, `Owner scope` set for a
   Seam question. A `⚠️ unverified` line's recommendation says how to verify it.
3. **A line that settles itself is not imported.** A bullet marked settled, or one that another page
   already answers, is reported for removal instead.
4. **On an architecture page or a scope,** replace the line with a link to its row (`Waiting on [a decision](…)`), at the claim
   it blocks.
5. **On the epic,** leave the line in place and list each replacement at the gate; the epic changes
   only after the user says yes.

## Spike — any layer

A question only a device, a browser or the code can answer is a Spike, never a Decisions row.

1. **Cut it at once** through `ticket-author`, dispatched by the main session: `Type = Spike`, `Epic` and `Scopes` set, `Status = Backlog`.
2. **The body uses the ticket sections** (→ [`ticket-authoring`](../../rules/ticket-authoring.md)):
   `## Product description` holds the question; `## Acceptance criteria` holds one finding per line
   that the spike must report; `## Tech details` holds what each possible result changes, scope by
   scope.
3. **One spike per session of checking:** questions answered on the same device or in the same
   browser pass share one spike.
4. **On the scopes,** `spec-page-author` ends the rule it blocks with `Waiting on [a spike](…)`.
5. **A Decisions row that holds the question** is set `Superseded` by `decision-author`, its body linking the spike, its `Affects tickets` set to the spike, and its
   scope relations cleared.

## Epic pass — Epic layer

**Blind product reader** (Opus):

> Fetch the epic at `<epic URL>` with the Notion fetch tool. Read nothing else — no other page, no
> repository file. List every state a member can reach that the epic does not settle: a screen, a
> mode, a layout, a failure, an empty state. Then list every term the epic uses without defining
> it. One line each, quoting the epic line it comes from. Write nothing in Notion. Write the report
> to `<path>` and return only the path.

Both writers get the report's path: `decision-author` turns each state into a Product decision with
a recommendation; `spec-page-author` turns each term into a `Proposed` Glossary row with `Epics` set
— or an alias on an existing row — drafted from the epic's own words, for the user to approve at the
gate.

## Architecture pass — Architecture layer

Run both agents together; `spec-page-author` compares.

**Current shape** (Sonnet):

> Read-only. In `/Users/chris/Dev/Web/TaroFlash`, reconstruct how the app does today what this
> epic changes: `<epic URL>` (fetch it for the area it touches). Report the systems that exist,
> what each one owns, how data and control move between them, and where each one breaks or carries
> a workaround. Cite `file:line` for every claim. Report facts only; propose nothing. Under 800
> words. Write the report to `<path>` and return only the path.

**Blind design** (Opus):

> Fetch the epic at `<epic URL>`. Read nothing else — no repository file, no other page. Design
> the ideal system that delivers it. Report its parts; for each part: its job in one sentence a
> non-engineer can read, what it reads from which other part, and what it exposes. Then list the
> questions only the epic could answer. Under 800 words. Write the report to `<path>` and return
> only the path.

**Compare** the two reports:

- Match each part to an existing Scope row of this epic by its job before creating one; a matched
  row gets `Architecture` set and keeps its body as old-shape input to its part pass.
- Every unmatched part of the blind design becomes a Scope row: `Status = Draft`, `Architecture` set, `Reads`
  set, and its one-sentence job as the body's summary.
- Every existing system the build touches gets a System decision, returned as a finding for
  `decision-author`: keep, extend, replace or remove,
  with a reason. Recommend the blind design's shape by default; recommend extending an existing
  system only with a reason from the epic or the platform, never from the effort it saves.
- Write the architecture body in the [`pages`](./pages.md) shape.

## Part pass — one scope

Run both agents together, once per scope the next-action rule picks; `spec-page-author` compares.

**Current shape** (Sonnet):

> Read-only. In `/Users/chris/Dev/Web/TaroFlash`, reconstruct how the app does this part's job
> today: `<scope's summary>`. Trace every place the job happens, in every layout. For each one:
> where it lives in the tree and where it renders, how it gets there, who holds its state and
> whether the state survives a layout change, a close or a re-render, and every duplicate or
> workaround. Cite `file:line` for every claim. Report facts only; propose nothing. Under 600
> words. Write the report to `<path>` and return only the path.

**Blind right shape** (Opus):

> Fetch these pages with the Notion fetch tool and read nothing else — no repository file, no other
> page: the epic `<epic URL>`, this part `<scope URL>`, and its neighbours `<every neighbour scope
URL>`. Read only the summary of this part; ignore the rest of its body. Treat the neighbours'
> contracts as given and do not redesign them. Design the ideal inside of this part. Report, under
> 600 words: its job in one plain sentence; its parts, each with what it knows and whom it feeds;
> what it exposes and what it reads from which neighbour, as a short TypeScript sketch; its
> guarantees; each sub-part another neighbour also needs; each responsibility that belongs to a
> neighbour or that no neighbour covers; and open questions split into product, boundary and
> internal. State each assumption in one clause. Write the report to `<path>` and return only the
> path.

**Compare** the two reports and the scope's existing body. Sort every difference:

| Difference                                   | Write                                                            | `Last pass`       |
| -------------------------------------------- | ---------------------------------------------------------------- | ----------------- |
| A sub-part another scope needs               | A child Scope row                                                | `New seam`        |
| A line of the contract changes               | The contract                                                     | `Boundary change` |
| An Open decision still bears on the contract | The contract, with the decision linked at the claim              | `Boundary change` |
| None of the above                            | Nothing on the scope; internal design becomes Internal decisions | `Fixed point`     |

Questions go through the skill's routing table, as findings in the receipt. Then check the leaf rule; a scope that fails it
gets child scopes and keeps `New seam`. A scope that is not at `Fixed point` gets another part pass
once its new neighbours hold stubs.

## Tracer pass — Spec layer

Run once every scope is at `Fixed point`, on Opus; `spec-page-author` compares.

> Fetch the epic at `<epic URL>` and every scope at `<scope URLs>`. Read nothing else. Pick the
> thinnest path a member takes through the epic that touches every scope. Walk it one step at a
> time. Report every step where a scope's contract does not give the next scope what it needs, and
> every epic line that no scope produces. One line each, naming both scopes or quoting the epic
> line. Write the report to `<path>` and return only the path.

A gap that a contract line closes is written to that scope and moves it to `Boundary change`. A gap
that needs a decision goes through the routing table. When the tracer finds nothing, write the
build plan on the spec: the traced path is slice 1.

## Ticket pass — Ticket layer

1. **Cut.** Dispatch one `ticket-author` per slice, in one message. Each ticket gets `Epic`,
   `Scopes`, `Slice` and `Status = Backlog`, and its body links its scopes rather than restating
   them. The brief names every `Decided` decision that affects the slice's
   scopes; each ticket that carries one lists it in `Affects tickets` and links it at the AC that
   carries it, a decision that rules something out as a negative AC.
2. **Coverage.** `spec-assessor` lists every `Decided` decision with `Affects scopes` set and no
   `Affects tickets`; it fails the Ticket layer. Re-brief the `ticket-author` of the slice that owns
   its scope.
3. **Decision check** — one blind agent per ticket, on Opus, in one message:

   > Fetch the ticket at `<ticket URL>`, every scope its `Scopes` field lists and every decision its
   > `Decisions` field lists. Read nothing else.
   > You will build this ticket alone. List every decision you would still make: a behaviour, a
   > type, a file, a name, a value. Give each a level: Product (what a member sees), System (which
   > system does it), Seam (what crosses to another scope) or Internal (only this ticket). One line
   > each, quoting the line that leaves it open. Then list every linked decision the ticket does not
   > carry out, and every AC that contradicts one; a decision that rules something out needs a
   > negative AC.
   > Write the report to `<path>` and return only the path.

4. **`decision-author` gets every report's path.** It routes Product, System and Seam findings and
   writes Internal findings as Internal decisions with `Affects tickets` set; `/groom` resolves them.
   It returns each decision a ticket does not carry, and the main session sends that back to the
   ticket's `ticket-author`.

# Passes

Each pass fixes one failing check from [`SKILL.md`](./SKILL.md)'s layer table. The
[`spec-wave`](../../workflows/spec-wave.js) workflow dispatches its agents; the writer named in its
section compares their reports and writes the result.

## Dispatch

- **Only passes on the wave's list run** (→ [`SKILL.md`](./SKILL.md) § Run). A finding a pass
  returns is filed at the wave's end, never turned into a new pass in the same run.
- **A report agent gets its brief by path** — a file in [`briefs/`](./briefs/README.md) — plus its
  parameters: the epic URL, the target page, the run folder and the report path. It writes the
  report to `<run folder>/reports/<pass>-<page ID>-current.md`, `-blind.md`, `-tracer.md` or
  `-check.md` and returns only the path.
- **A blind agent's neighbours are every scope in `<run folder>/scopes.md`,** a Draft stub
  included. A neighbour it leaves out is a seam the pass cannot see.
- **Current-shape agents are `general-purpose` on Sonnet.** Blind agents are `general-purpose` on
  Opus, and read only their brief, `scopes.md` and Notion.
- **The writer compares; no report agent sees the other's report.** The writer reads both reports
  and any old-shape content on the page.
- **Every writer writes its receipt to `<run folder>/receipts/<label>.md`** and returns only the
  path. The receipt holds the pages changed, the findings, and the gate items, word for word.

## Import pass — any layer

Moves every open question written on a page into Decisions, so the gate and the staleness rules see
it. `decision-author` runs it, with no report agent.

1. **Query Decisions on `Epic` first;** a question an existing row already holds is not imported
   again.
2. **An Internal question is not imported.** It is returned for `spec-page-author` to write as a
   build note on its scope (→ [`pages`](./pages.md#scope)).
3. **One Open row per Product or System question:** its gist as the title and its body in the [`pages`](./pages.md#decision) shape, `Level` from the skill's routing
   table, `Epic` set, `Affects scopes` set to every scope it would change. A `⚠️ unverified` line's
   recommendation says how to verify it.
4. **A line that settles itself is not imported.** A bullet marked settled, or one that another page
   already answers, is reported for removal instead. A `Planning question:` line is never
   imported.
5. **On a scope,** replace the line with a mention of its row (`Waiting on <mention>`), at the
   claim it blocks.
6. **On the epic,** leave the line in place and list each replacement at the gate; the epic changes
   only after the user says yes.

## Spike — any layer

A question only a device, a browser or the code can answer is a Spike, never a Decisions row.

1. **Cut it in the wave's filing step** through `ticket-author`: `Type = Spike`, `Epic` and
   `Scopes` set, `Status = Backlog`.
2. **The body uses the ticket sections** (→ [`ticket-authoring`](../../rules/ticket-authoring.md)):
   `## Product description` holds the question; `## Acceptance criteria` holds one finding per line
   that the spike must report; `## Tech details` holds what each possible result changes, scope by
   scope.
3. **One spike per session of checking:** questions answered on the same device or in the same
   browser pass share one spike.
4. **On the scopes,** `spec-page-author` ends the rule it blocks with `Waiting on <mention>` of the spike.
5. **A Decisions row that holds the question** is set `Superseded` by `decision-author`, its body linking the spike, its `Affects tickets` set to the spike, and its
   scope relations cleared.

## Epic pass — Epic layer

**Blind product reader** (Opus):

Brief: [`briefs/blind-product.md`](./briefs/blind-product.md).

Both writers get the report's path: `decision-author` turns each state into a Product decision with
a recommendation; `spec-page-author` turns each term into a `Proposed` Glossary row with `Epics` set
— or, for a synonym, an alias on the existing row with the term written in its place — drafted from the epic's own words, for the user to approve at the
gate.

## Shape pass — Epic layer

Run both agents together; `spec-page-author` compares.

**Current shape** (Sonnet):

Brief: [`briefs/current-shape.md`](./briefs/current-shape.md).

**Blind design** (Opus):

Brief: [`briefs/blind-shape.md`](./briefs/blind-shape.md).

**Compare** the two reports:

- Write no Scope row; the parts wait for the Outline pass. Keep the blind design's parts in the
  receipt for it.
- Every existing system the build touches gets a System decision, returned as a finding for
  `decision-author`: keep, extend, replace or remove,
  with a reason. Recommend the blind design's shape by default; recommend extending an existing
  system only with a reason from the epic or the platform, never from the effort it saves.
- Propose `Shape` as a suggested edit on the epic, in the [`pages`](./pages.md#shape) shape.

## Outline pass — Outline layer

Runs once `Shape` is accepted, with no report agent. `spec-page-author` writes it from the epic,
its accepted `Shape` and the epic's existing Scope rows.

1. **One part per job the `Shape` describes,** cut by the leaf rule as far as the `Shape` shows it.
   A part the `Shape` leaves unclear is one stub; its part pass splits it later.
2. **Match each part to an existing Scope row of this epic by its job before creating one.** A
   matched row keeps its body as old-shape input to its part pass, below a new domain statement.
3. **Every part is a Scope row:** `Status = Draft`, `Epic`, `Order` and `Reads` set, the body an
   outline stub (→ [`pages`](./pages.md#outline-stub)). `Order` puts every scope before the scopes
   that read it.
4. **The receipt lists every stub,** its name and domain statement word for word, in `Order`, for
   the gate's outline item.

## Part pass — the active scope

Run both agents together on the active scope (→ [`SKILL.md`](./SKILL.md) § Next action);
`spec-page-author` compares.

**Current shape** (Sonnet):

Brief: [`briefs/current-part.md`](./briefs/current-part.md).

**Blind right shape** (Opus):

Brief: [`briefs/blind-part.md`](./briefs/blind-part.md).

**Compare** the two reports and the scope's existing body. Sort every difference:

| Difference                                   | Write                                               | `Last pass`       |
| -------------------------------------------- | --------------------------------------------------- | ----------------- |
| A sub-part another scope needs               | A child Scope row                                   | `New seam`        |
| A line of the contract changes               | The contract                                        | `Boundary change` |
| An Open decision still bears on the contract | The contract, with the decision linked at the claim | `Boundary change` |
| None of the above                            | Internal design as build notes, nothing else        | `Fixed point`     |

A difference in wording alone — the same claim, phrased another way or to a newer `pages` rule — is
no difference: it is not written and does not move `Last pass`.

Hold every question to the contract test first: one that fails it is a build note, written with its
pick. The rest go through the skill's routing table, as findings in the receipt. Then check the leaf
rule; a scope that fails it returns its split as a planning question and keeps `New seam`. A scope
that is not at `Fixed point` gets another part pass in a later wave, once the user has answered what
holds it.

## Tracer pass — Ticket layer

Run once every scope is at `Fixed point`, on Opus.

Brief: [`briefs/tracer.md`](./briefs/tracer.md).

`spec-page-author` handles the gaps. A gap that a contract line closes is written to that scope and
moves it to `Boundary change`. A gap that needs a decision goes through the routing table. When the
tracer finds no gap, its report ends with a cut list, and `ticket-author` cuts it in the same wave.
The cut list is never written to a page.

## Ticket pass — Ticket layer

1. **Cut.** One `ticket-author` cuts the whole cut list, in its order, and copies each scope's
   build notes into the `## Tech details` of the tickets that build them. Each ticket gets `Epic`,
   `Scopes`, `Blocked By` and `Status = Backlog`, and its body links its scopes rather than restating
   them. `ticket-author` reads every `Decided` decision that affects those scopes; each ticket that
   carries one lists it in `Affects tickets` and links it at the AC that carries it, a decision that
   rules something out as a negative AC.
2. **Coverage.** `spec-assessor` lists every `Decided` decision with `Affects scopes` set and no
   `Affects tickets`; it fails the Ticket layer. A `ticket-cut` pass on its scope briefs
   `ticket-author` to carry it.
3. **Decision check** — one blind agent per ticket, on Opus. Brief:
   [`briefs/decision-check.md`](./briefs/decision-check.md).

4. **`decision-author` gets every report's path.** It routes Product and System findings. Internal
   findings are `/groom`'s and are not filed.
   It returns each decision a ticket does not carry, and the next wave sends that back to the
   ticket's `ticket-author`.

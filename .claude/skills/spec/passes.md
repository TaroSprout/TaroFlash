# Passes

What each pass's writer does with its reports. Which passes a wave runs is
[`SKILL.md`](./SKILL.md#stages); which agent and brief each pass dispatches is the
[`spec-wave`](../../workflows/spec-wave.js) workflow. No report agent sees another's report; the
writer reads them all, plus any old-shape content on the page.

## Import

Moves every open question written on a page into Decisions. `decision-author` runs it, with no
report agent.

1. **One Open row per Product or System question,** in the [`pages`](./pages.md#decision) shape,
   `Level` and relations per [`SKILL.md`](./SKILL.md#route-every-finding). A `⚠️ unverified` line's
   recommendation says how to verify it.
2. **A line that settles itself is not imported.** A bullet marked settled, or one that another page
   already answers, is reported for removal instead.

## Spike

1. **Cut it at filing** through `ticket-author`: `Type = Spike`, `Epic` and `Scopes` set,
   `Status = Backlog`.
2. **The body uses the ticket sections** (→ [`ticket-authoring`](../../rules/ticket-authoring.md)):
   `## Product description` holds the question; `## Acceptance criteria` holds one finding per line
   that the spike must report; `## Tech details` holds what each possible result changes, scope by
   scope.
3. **One spike per session of checking:** questions answered on the same device or in the same
   browser pass share one spike, and a question that shares an existing spike's session extends
   that spike.
4. **A Decisions row that holds the question** is set `Superseded` by `decision-author`, its body
   linking the spike, its `Affects tickets` set to the spike, and its scope relations cleared.

## Epic pass

`decision-author` turns each unsettled state in the blind product report into a Product decision
with a recommendation. `spec-page-author` turns each undefined term into a `Proposed` Glossary row
with `Epics` set — or, for a synonym, an alias on the existing row with the term written in its
place — drafted from the epic's own words.

## Shape pass

`spec-page-author` compares the current-shape and blind-design reports, and anything `/architect`
wrote for the epic:

- **Write no Scope row.** Keep the blind design's parts in the receipt for the Outline pass.
- **Every existing system the build touches gets a System decision,** returned as a finding: keep,
  extend, replace or remove, with a reason. Recommend the blind design's shape by default; recommend
  extending an existing system only with a reason from the epic or the platform, never from the
  effort it saves.
- **Propose `Shape` on the epic,** in the [`pages`](./pages.md#shape) shape.

## Outline pass

`spec-page-author` writes it from the epic, its accepted `Shape` and the epic's existing Scope
rows, with no report agent.

1. **One part per job the `Shape` describes,** cut by the leaf rule as far as the `Shape` shows it.
   A part the `Shape` leaves unclear is one stub; its part pass splits it later.
2. **Match each part to an existing Scope row of this epic by its job before creating one.** A
   matched row keeps its body as old-shape input to its part pass, below a new domain statement.
3. **Every part is a Scope row:** `Status = Draft`, `Epic`, `Order` and `Reads` set, the body an
   outline stub (→ [`pages`](./pages.md#outline-stub)). `Order` puts every scope before the scopes
   that read it.

## Part pass

`spec-page-author` compares the current-part and blind-part reports with the active scope's
existing body, and sorts every difference that passes the write test:

| Difference                                   | Write                                               | `Last pass`       |
| -------------------------------------------- | --------------------------------------------------- | ----------------- |
| A split (→ `SKILL.md` § The leaf rule)       | `Draft` child Scope rows                            | `New seam`        |
| A line of the contract changes               | The contract                                        | `Boundary change` |
| An Open decision still bears on the contract | The contract, with the decision linked at the claim | `Boundary change` |
| None of the above                            | Internal design as build notes, nothing else        | `Fixed point`     |

A scope's first part pass also applies every `Decided` decision in its `Decisions`.

## Tracer pass

`spec-page-author` handles the tracer's gaps:

- **A gap that passes the contract test** is a suggested edit on that scope's contract
  (→ [`SKILL.md`](./SKILL.md#status-moves)).
- **A gap that fails it** is a build note on that scope; its `Status` stays.
- **A gap that needs a decision** goes through the routing table.

When the tracer finds no gap, its report ends with a cut list: `spec-page-author` writes nothing,
and `ticket-author` cuts it in the same wave. The cut list is never written to a page.

## Ticket pass

1. **Cut.** A tracer report with no cut list cuts nothing. Otherwise one `ticket-author` cuts the
   whole cut list, in its order, reading the `Decided` decisions on its scopes from Notion, and copies each scope's
   build notes into the `## Tech details` of the tickets that build them. Each ticket gets `Epic`,
   `Scopes`, `Blocked By` and `Status = Backlog`, and its body links its scopes rather than
   restating them. Each ticket that carries a `Decided` decision affecting its scopes lists it in
   `Affects tickets` and links it at the AC that carries it, a decision that rules something out as
   a negative AC.
2. **Ticket-cut.** For a scope whose `Decided` decision no ticket carries, `ticket-author` reads it
   from Notion and carries it the same way.
3. **Decision check.** `decision-author` routes each Product and System finding, and returns each
   decision a ticket does not carry; the next wave's `ticket-cut` carries it.

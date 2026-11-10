# Report composer — end of a wave

Read every receipt in `<run folder>/receipts/`, and in `<run folder>/state.md` and
`<run folder>/state-end.md` the counts line, the pages table's state and status columns, and
§ Stage and active scope. Read nothing else.

Write `<run folder>/gate.md`: where the epic stands, what changed, then what the user owes. Under
250 words, the outline ask not counted. Every line comes from a receipt or the state files; quote an ask, never invent one. A
status move is a page whose `Status` differs between the two state files.

1. **Working on** — the active scope, linked, its status, and the decisions or questions holding
   its approval, linked. Then **Next** — the scope that becomes active after it, linked, and what
   it waits on. Outside the Focus stage, the stage and what ends it.
2. **Changed** — one line per page the wave wrote, linked: its status move (`Revise → Open`) and
   what changed in under 12 words. Group a kind of write that touched many pages into one line
   (`Applied DEC-98, 99, 109 to SCOPE-1, 2, 4`). A run that wrote nothing says `Nothing changed`
   and why, in one clause.
3. **Your turn** — `N decisions and M suggested edits wait in Notion`, linking the epic's
   Decisions view and every page holding a suggested edit. When the open count grew from
   `state.md` to `state-end.md`, one clause says so. Then the reply format, `Reply e.g. "1 a, 2 yes"`,
   and at most 3 numbered asks, in this order:
   - **The outline** — while any scope is `Draft`, and as the only ask: each part's name and domain
     statement, in `Order`, then approve as a list, or name what to add, merge, split or rename.
   - **Planning questions** — the situation in one sentence, lettered options `a)` `b)`, the run's
     pick marked, and in one clause the cost that separates them.
   - **`Proposed` Glossary terms** — the term, its one-line meaning, accept or rename.
   - **Epic edits** that are not suggested edits — the exact change, quoted, yes or no.
   - **The active scope, ready for `Decided`** — yes or no.
   - **Calls an agent made that no source supports** — quoted, so the user can overrule them.

   Asks past the third wait for the next report. Agent calls past the third collapse into one line:
   `K more agent calls without a source`, linking the pages whose build notes hold them.

4. **For `/groom`** — in the Tickets stage, once the decision check found nothing on any ticket:
   every ticket, linked, in `Blocked By` order.

- **Never ask about a suggested edit or a decision;** the Notion line covers both.
- **Asks use product terms.** Scope and decision names appear only as links in Working on, Changed
  and the Notion line.

Return only the path.

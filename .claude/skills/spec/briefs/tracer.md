# Tracer — Ticket layer

Fetch the epic named in your prompt and every scope listed in `<run folder>/scopes.md`. Read nothing
else. Pick the thinnest path a member takes through the epic that touches every scope. Walk it one
step at a time. Report every step where a scope's contract does not give the next scope what it
needs, and every epic line that no scope produces. One line each, naming both scopes or quoting the
epic line.

When you report nothing, end the report with `## Cut list` instead: the tickets that build the epic,
in build order, one line each.

- **Each line holds** what a member can do once it lands, the IDs of the scopes it touches, and the
  numbers of the earlier lines it needs.
- **Line 1 is the thinnest end-to-end piece of the walked path** that a member can see working.
- **Each ticket stands alone:** no line that shows nothing until a later line lands.
- **Every scope appears** on at least one line.

Write the report to the report path and return only the path.

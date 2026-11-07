# Decision check — Ticket layer

Fetch the ticket named in your prompt, every scope its `Scopes` field lists and every decision its
`Decisions` field lists. Read nothing else.

You will build this ticket alone. List every decision you would still make: a behaviour, a type, a
file, a name, a value. Give each a level: Product (what a member sees), System (which system does
it), Seam (what crosses to another scope) or Internal (only this ticket). One line each, quoting the
line that leaves it open. Then list every linked decision the ticket does not carry out, and every
AC that contradicts one; a decision that rules something out needs a negative AC.

Write the report to the report path and return only the path.

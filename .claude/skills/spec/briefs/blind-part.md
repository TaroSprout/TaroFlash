# Blind right shape — Part pass

Fetch these pages with the Notion fetch tool: the epic and the scope named in your prompt, and as
its neighbours every other scope listed in `<run folder>/scopes.md`. Read nothing else — no
repository file, no other page. Read only the summary of this part; ignore the rest of its body.
Treat each neighbour's contract, or its domain statement where it has no contract yet, as given, and
do not redesign it.

Design the ideal inside of this part. Report, under 600 words:

- its job in one plain sentence;
- its parts, each with what it knows and whom it feeds;
- what it exposes and what it reads from which neighbour, as a short TypeScript sketch;
- its guarantees;
- each sub-part another neighbour also needs;
- each responsibility that belongs to a neighbour or that no neighbour covers;
- open questions, split into product and boundary — only those whose answer changes what a member
  sees or what this part exposes, guarantees or reads;
- internal questions, each with your pick, one line each.

State each assumption in one clause. Write nothing in Notion. Write the report to the report path
and return only the path.

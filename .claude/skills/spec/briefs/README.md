# Briefs

One file per report agent of [`passes`](../passes.md). The agent is dispatched with this file's
path and its parameters — the epic URL, the target page, the run folder, the report path — and
reads nothing else of the repository but this file. `<run folder>/scopes.md`, which `spec-assessor`
writes, holds every scope's ID, name and URL.

Every report is written to the report path. The agent returns only that path.

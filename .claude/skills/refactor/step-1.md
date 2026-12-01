Survey <feature> through the <lens> lens. Name the single highest-value refactor that lens finds.
The size of the change is irrelevant.

| Lens           | Pick the change that…                                                                                                     | Survey                                                                              |
| -------------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `architecture` | most improves the feature's shape — boundaries, layering, data flow                                                       | the feature's full bounds                                                           |
| `shrink`       | removes the most files, lines, states, or layers of indirection with behaviour unchanged                                  | the feature's full bounds                                                           |
| `extract`      | moves a job the feature does that isn't specific to it into a shared composable, `ui-kit`/`layout-kit` primitive, or util | the feature's full bounds, then the whole codebase for a home and a second consumer |
| `consolidate`  | collapses the most separate implementations of one job — in this feature and elsewhere — into one                         | the whole codebase, for every implementation of each job the feature does           |
| `decouple`     | routes the feature's reach into another domain's internals through that domain's public surface                           | every import crossing the feature's bounds, in both directions                      |

- **`shrink`**: the proposal states the files and lines removed, marked as an estimate.
- **`extract`**: a candidate qualifies only with a second consumer today or an existing shared home it joins; the proposal names both.
- **`consolidate`**: the proposal lists every implementation by file and names the one that survives.

---
lastUpdated: 2026-12-19T00:00:00Z
paths:
  - 'src/**/*.{ts,vue}'
---

# Architecture Conventions

**Scope: `src/` — where things live and which doc governs them.**

**TaroFlash** = spaced-repetition flashcard app (FSRS via `ts-fsrs`). Vue 3 SPA, Supabase backend.

## Layout

| Directory             | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/api/`            | Supabase calls — RPC + table ops per entity: `billing`, `cards`, `decks`, `feedback`, `lessons`, `media`, `members`, `review-pacing`, `reviews`                                                                                                                                                                                                                                                                                                                                                                                                               |
| `src/components/`     | Vue components; `ui-kit/` and `layout-kit/` hold the base primitives                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `src/composables/`    | Reusable composition functions (modal, alert, prompt, shortcuts, settings, storage, fsrs, can, per-domain folders); `data/` mirrors `src/data/` with one file per kind of live and write hooks behind its `index.ts`, which only screen roots import live hooks from                                                                                                                                                                                                                                                                                          |
| `src/stores/`         | Pinia stores: `session`, `member`, `theme`, `notice-store`, `shortcut-store`, `taro-phone`                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `src/layout-context/` | Layout Context: the frame rule, the app-wide layout answer and its measurers; `frame.vue` sets the frame flags, `frame.css` the frame regions                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `src/views/`          | Routed pages; `authenticated.vue` wraps the protected routes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `src/styles/`         | Global CSS + TailwindCSS 4 config; `stations.css` holds the neutral roles, `palettes.gen.css` (generated) the accent roles                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `src/sfx/`            | Custom audio engine behind the `v-sfx` directive                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `src/data/`           | One folder per kind of device data (table in `table.ts`, sync writes in `writes.ts`, read queries in `reads.ts`), exported from its `index.ts` with nothing Vue-specific so it loads outside the browser; reads are declared with `defineRead` from `@/sync`; `device-writes.ts` holds the one record of every kind's writes and `device-tables.ts` of every kind's tables; `rank.ts` holds the shared position helpers                                                                                                                                       |
| `src/sync/`           | Local-first sync: unsent-change table in `tables/`, named writes that build their args inside the write's transaction, write registry, row-write factory, UUIDv7 device ids, touched tables, widened through the tables' declared delete cascades, the device engine with its write port and live queries (each read re-run when a write or pull touches a table it declares, latest result only) and a `startSync` that takes the server transport and runs the per-member sync loop (send then pull) and its triggers — no Vue, Pinia or kind of data named |
| `types/`              | Shared TypeScript types — outside `src/`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

- **Routing** — public routes (welcome, auth callback, legal) vs authenticated routes behind
  `authenticated.vue`. Main authenticated views: dashboard (deck list), deck study view.
- **State** — session + member profile are global Pinia stores; most other state is local or
  composable-scoped.
- **Card text** — a plain `contenteditable` editor (`src/components/card/text-editor.vue`).

## Spokes

Read the relevant one before editing:

- **Composing components** → [`composition`](./architecture/composition.md)
- **Anything that calls Supabase, or any new `src/api/<domain>/` work** → [`api-layer`](./architecture/api-layer.md)
- **Adding helpers, defaults, formatters, validators** → [`utils`](./architecture/utils.md)
- **Shared editor state across nested components / modals** → [`provide-inject`](./architecture/provide-inject.md)
- **Touching `src/components/ui-kit/` or `src/components/layout-kit/`** → [`ui-kit`](./architecture/ui-kit.md)
- **Giving a surface a foil, holo, or sheen finish** → [`ui-kit`](./architecture/ui-kit.md#material-finishes)
- **Wiring a third-party analytics/tracking SDK** → [`vendor-chokepoint`](./architecture/vendor-chokepoint.md)

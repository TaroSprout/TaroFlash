---
lastUpdated: 2026-11-24T00:00:00Z
paths:
  - 'src/**/*.{ts,vue}'
  - 'shared/**'
  - 'supabase/functions/**'
---

# Architecture Conventions

**Scope: `src/` — where things live and which doc governs them — plus the module boundaries that
also close `shared/` and `supabase/functions/`.**

**TaroFlash** = spaced-repetition flashcard app (FSRS via `ts-fsrs`). Vue 3 SPA, Supabase backend.

## Layout

| Directory             | Purpose                                                                                                                                         |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/api/`            | Supabase calls — RPC + table ops per entity: `billing`, `cards`, `decks`, `feedback`, `lessons`, `media`, `members`, `review-pacing`, `reviews` |
| `src/components/`     | Vue components; `ui-kit/` and `layout-kit/` hold the base primitives                                                                            |
| `src/composables/`    | Reusable composition functions (modal, alert, prompt, shortcuts, settings, storage, fsrs, can, per-domain folders)                              |
| `src/stores/`         | Pinia stores: `session`, `member`, `theme`, `notice-store`, `shortcut-store`, `taro-phone`                                                      |
| `src/layout-context/` | Layout Context: the frame rule, the app-wide layout answer and its measurers; `frame.vue` sets the frame flags, `frame.css` the frame regions   |
| `src/views/`          | Routed pages; `authenticated.vue` wraps the protected routes                                                                                    |
| `src/styles/`         | Global CSS + TailwindCSS 4 config; `stations.css` holds the neutral roles, `palettes.gen.css` (generated) the accent roles                      |
| `src/sfx/`            | Custom audio engine behind the `v-sfx` directive                                                                                                |
| `types/`              | Shared TypeScript types — outside `src/`                                                                                                        |

- **Routing** — public routes (welcome, auth callback, legal) vs authenticated routes behind
  `authenticated.vue`. Main authenticated views: dashboard (deck list), deck study view.
- **State** — session + member profile are global Pinia stores; most other state is local or
  composable-scoped.
- **Card text** — a plain `contenteditable` editor (`src/components/card/text-editor.vue`).

## Module boundaries

A module is each folder under `shared/`, `supabase/functions/` (`_shared` included), `src/api/`,
`src/stores/`, `src/views/` and `src/composables/`, plus `src/layout-context/`. The
`module-shape`, `module-deep-import` and `module-public-surface` guards enforce these bullets.

- **A new module gets `index.ts` and `public-api.txt` at its root in the commit that creates its
  folder.**
- **Every file in a module other than `index.ts` is internal** — no `internal/` folder needed.
- **Code outside a module imports only its `index.ts`**, by alias or relative path alike.
- **A module's own tests count as inside it**: colocated `*.test.ts`, and
  `tests/{unit,integration,browser}/<module path without src/>/**`.
- **`public-api.txt` lists every name `index.ts` exports, one per line**, changed in the same
  commit as the entry.
- **Never `export *` from a module entry.**
- **Need an internal from outside? Add a module function that does the work and export it** —
  never re-export the internal so its logic is rebuilt elsewhere.

## Spokes

Read the relevant one before editing:

- **Composing components** → [`composition`](./architecture/composition.md)
- **Anything that calls Supabase, or any new `src/api/<domain>/` work** → [`api-layer`](./architecture/api-layer.md)
- **Adding helpers, defaults, formatters, validators** → [`utils`](./architecture/utils.md)
- **Shared editor state across nested components / modals** → [`provide-inject`](./architecture/provide-inject.md)
- **Touching `src/components/ui-kit/` or `src/components/layout-kit/`** → [`ui-kit`](./architecture/ui-kit.md)
- **Wiring a third-party analytics/tracking SDK** → [`vendor-chokepoint`](./architecture/vendor-chokepoint.md)

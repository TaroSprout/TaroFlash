# tests/support — view and section objects

Specs read the DOM only through the objects here. A spec never writes a selector, a testid, or a
component lookup; it asks an object for a named getter and asserts on what comes back.
`test-hygiene/no-raw-selector` enforces this on every directory listed in its `files`
(`vite.config.ts`); a migration PR adds the directories it finished.

## Layout and placement

```
vtu/          Section, View, mountComponent — the VTU driver (integration + browser tiers)
playwright/   PwSection, PwView — the Playwright driver (e2e only)
components/   mirrors src/components/ — one folder per component block
overlay/      mirrors src/overlay/
views/<view>/ one view object, plus sections/ for blocks written under src/views/<view>/
views/sections/   cross-view chrome whose source lives under src/views/
actions/      multi-step flows: <domain>.js takes VTU objects, <domain>.ts takes a Playwright page
```

- **The source file that writes the block decides the folder**, never the test folder.
  `src/components/ui-kit/paperclips.vue` → `components/ui-kit/paperclips/`;
  `src/components/layout-kit/dialog-card/index.vue` → `components/layout-kit/dialog-card/` itself;
  `src/views/shop/detail.vue` → `views/shop/sections/detail/`, moving to `views/sections/detail/` once
  a second view renders it.
- **One folder per section**: `selectors.js`, the VTU driver `<name>.js`, and — only when an e2e spec
  needs it — `<name>.pw.ts` plus `selectors.d.ts`.
- Files are kebab-case; classes are PascalCase named for the component (`DialogCardHeader`); a view
  object is `<Name>View` in `<name>-view.js`.
- Support files are `.js`. Only Playwright drivers, their `selectors.d.ts`, and e2e actions are `.ts`.

## selectors.js

Pure data, no imports — the `no-dead-testid-in-section` guard imports it and checks that every
`block__element` is written somewhere in `src/**`.

```js
export const THEME_PICKER = {
  block: 'theme-picker',
  elements: ['label', 'grid'],
  dynamic: ['option-']
}
```

- `elements` — static `block__element` testids, kebab-case as written in `src`.
- `dynamic` — prefixes of templated testids (`theme-picker__option-${name}`), read with
  `this.keyed('option-', name)`.
- `rootless: true` — the block has no root node of its own (only `login__trigger` exists); elements
  are read straight from the scope.
- Several maps may share one file when a component writes several blocks (`INPUT_CONTAINER`, `INPUT`).

## Writing a section (VTU)

```js
import UiPaperclips from '@/components/ui-kit/paperclips.vue'
import { Section } from '@tests/support/vtu/section'
import { PAPERCLIPS } from './selectors.js'

export class Paperclips extends Section {
  static map = PAPERCLIPS
  static component = UiPaperclips

  get amount() {
    return this.el('amount')
  }
}
```

- **Adding a getter**: add the element to `selectors.js`, then a snake_case getter
  (`owned-count` → `owned_count`) returning `this.el(...)`. Getters return VTU wrappers or child
  sections, never primitives, and never call `expect`.
- `this.el(name)` / `this.all(name)` — one or all `block__name` inside the root. A name not in the
  map throws; a missing root yields a wrapper whose `exists()` is `false`.
- `this.keyed(prefix, key)` — a `dynamic` element.
- `this.outer(name)` — an element the component renders beside its root (fragment siblings).
- `this.each(name, SectionClass)` — one child section per `block__name` match.
- `this.child(Component)` / `this.children(Component)` — component lookups; pass a section class as
  the second argument to get that object back instead of the bare wrapper.
- Non-testid nodes (`input`, `form`, `img`) get a named getter (`this.root.find('input')`) — the
  spec never sees the tag.
- Nested sections take the parent section as scope — `new DialogCardHeader(this)` — never a wrapper
  captured once. Every getter re-queries on each read, so an object held across a re-render stays
  live.
- Options on any section: `{ block }` re-roots a map whose block is passed in as a prop, `{ index }`
  picks one of several matching roots, `{ from_body }` roots at `document.body`.
  `SectionClass.every(scope)` returns one section per matching root.

## Mounting

```js
const header = DialogCardHeader.mount({ props, stubs, shallow, attachTo, global: { plugins } })
const shop = ShopView.mount({ props })
```

`Section.mount` / `View.mount` take the same option bag as `tests/helpers/mount.js` `mountWith`
(`stubs` and `global.stubs` merge). It is the only mount a spec calls. The mounted object exposes
`emitted(name)`, `props(name)`, `setProps(props)`, `unmount()`. Mock state (`vi.mock`, `vi.hoisted`,
toggled refs) stays in the spec; a local `given…()` helper may set it but never mounts.

A view object extends `View` and sets `static map` (its root block) and `static component`.

## Teleported content — from_body

Overlays, tooltips and portaled panels render outside the mount wrapper. Their objects set
`static from_body = true` (`Tooltip`, `OverlayLayer`, `OverlayBackdrop`, `PortaledPanel`), so their
root is looked up in `document.body`. Everything open in the body is visible to them — use
`{ index }`, `every()`, or a block override when more than one can be open.

## Playwright drivers

`<name>.pw.ts` extends `PwSection` / `PwView` and imports the same `selectors.js`; getters return
`Locator`s. Because `tests/` is type-checked without `allowJs`, each `selectors.js` a driver imports
needs a sibling `selectors.d.ts` declaring its exports as `SelectorMap`. Use relative imports in
`.ts` files — Playwright does not know the `@tests` alias. A `PwView` sets `static path` and has
`goto()`.

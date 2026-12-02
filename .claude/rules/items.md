---
lastUpdated: 2026-12-01T00:00:00Z
paths:
  - 'shared/items/**'
  - 'src/stores/inventory/**'
  - 'src/api/inventory/**'
  - 'src/components/items/**'
---

# Items

**Owns where an item's key, holding cap, and presentation are declared.** Reaches you editing an
item declaration, its presentation, or the inventory store or api.

## Declaring

- **Declare every item as a `defineItem({ key, max })` constant in `shared/items/index.ts`,
  included in `ITEMS`.**
- **Keep `shared/items` to keys and caps, never prices, icons, palettes, or purchase logic.**
- **Never remove a key from `ITEMS` while a member may still hold it** — the inventory drops a held
  key it doesn't declare.

## Holding

- **Read whether an item fits from the inventory store's `isFull` or `roomFor`, never compare an
  owned count to `max` outside the inventory store.**

## Presentation

- **Give every key its icon and appearance in `src/components/items/presentation.ts`'s
  `ITEM_PRESENTATIONS`, never in a feature's own map.**

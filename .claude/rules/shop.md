---
lastUpdated: 2026-12-01T00:00:00Z
paths:
  - 'shared/shop/**'
  - 'src/views/shop/**'
  - 'src/stores/shop/**'
  - 'src/api/shop/**'
---

# Shop

**Owns what the shop sells and at what price, and how a listing is bought.** Reaches you editing a
shop listing, the shop store or api, or any file in the shop view.

## Listing

- **Declare an item in `shared/items`, never in the shop** — the item's own rules live in
  [`items`](./items.md).
- **List every item the shop sells as a `defineListing({ item, cost })` constant in
  `shared/shop/index.ts`, included in `SHOP_LISTINGS`.**
- **Keep `shared/shop` to prices, never caps, icons, palettes, or purchase logic.**
- **Delist an item by removing its listing from `SHOP_LISTINGS`, never by removing the item from
  `ITEMS`.**
- **Read a price from its listing's `cost`, never restate it as a literal in a view, composable, or
  test fixture.**

## Catalog

- **Build a `src/views/shop/catalog.ts` entry from a listing joined to its item's presentation,
  adding nothing but the listing's `cost`.**

## Buying

- **Buy an item only through `useShopStore().buy`, never by calling the buy mutation from a view or
  composable.**
- **Send each purchase's cost from its listing's `cost`, never from a price list kept on the
  server.**
- **Leave whether an item fits to the inventory store, per [`items`](./items.md#holding).**

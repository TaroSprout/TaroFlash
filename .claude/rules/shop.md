---
lastUpdated: 2026-12-01T00:00:00Z
paths:
  - 'shared/shop/**'
  - 'src/views/shop/**'
  - 'src/stores/shop/**'
  - 'src/api/shop/**'
---

# Shop

**Owns where a shop item's key, price, and presentation are declared, and how an item is bought.**
Reaches you editing a shop declaration, the shop store or api, or any file in the shop view.

## Declaring

- **Declare every shop item as a `defineShopItem({ key, cost })` constant in `shared/shop/index.ts`.**
- **List every shop item in `SHOP_ITEMS`.**
- **Keep `shared/shop` to keys and prices, never icons, palettes, or purchase logic.**
- **Give every new key its icon and appearance in `src/views/shop/catalog.ts`'s presentation map,
  never a cost.**
- **Read a price from the item's `cost`, never restate it as a literal in a view, composable, or
  test fixture.**

## Buying

- **Buy an item only through `useShopStore().buy`, never by calling the buy mutation from a view or
  composable.**
- **Send each purchase's cost from the item's `cost`, never from a price list kept on the server.**

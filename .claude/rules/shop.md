---
lastUpdated: 2026-11-30T00:00:00Z
paths:
  - 'shared/shop/**'
  - 'src/views/shop/**'
---

# Shop

**Owns where a shop item's key, price, and presentation are declared.** Reaches you editing a shop
declaration or any file in the shop view.

## Declaring

- **Declare every shop item as a `defineShopItem({ key, cost })` constant in `shared/shop/index.ts`.**
- **List every shop item in `SHOP_ITEMS`.**
- **Keep `shared/shop` to keys and prices, never icons, palettes, or purchase logic.**
- **Give every new key its icon and appearance in `src/views/shop/catalog.ts`'s presentation map,
  never a cost.**
- **Read a price from the item's `cost`, never restate it as a literal in a view, composable, or
  test fixture.**

## Pricing on the server

- **Mirror every key and cost in the server's purchase price check once purchases exist** — the
  server charges its own price, so a price changed only in `shared/shop` never reaches a purchase.

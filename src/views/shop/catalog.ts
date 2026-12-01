import type { ItemDeclaration, ItemKey } from '@shared/items'
import { SHOP_LISTINGS, type ShopListing } from '@shared/shop'
import { presentationOf, type ItemPresentation } from '@/components/items'

export type ShopItem = ItemDeclaration<ItemKey> & ItemPresentation & { cost: number }

function toShopItem({ item, cost }: ShopListing<ItemKey>): ShopItem {
  return { ...item, ...presentationOf(item.key), cost }
}

const [first, ...rest] = SHOP_LISTINGS

export const SHOP_CATALOG: readonly [ShopItem, ...ShopItem[]] = [
  toShopItem(first),
  ...rest.map(toShopItem)
]

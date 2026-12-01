import type { ItemDeclaration, ItemKey } from '@shared/items'
import type { ShopListing } from '@shared/shop'
import { createEventHook } from '@/utils/event-hook'

type Change = { from: number; to: number }

export type PricedItem = ItemDeclaration<ItemKey> & Pick<ShopListing, 'cost'>

export type ShopPurchased = {
  item: PricedItem
  balance: Change
  owned: Change
}

export const shopEvents = {
  purchased: createEventHook<ShopPurchased>()
}

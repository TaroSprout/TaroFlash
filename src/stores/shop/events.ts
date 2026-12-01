import type { ItemDeclaration, ItemKey } from '@shared/items'
import { createEventHook } from '@/utils/event-hook'

type Change = { from: number; to: number }

export type ShopPurchased = {
  item: ItemDeclaration<ItemKey>
  balance: Change
  owned: Change
}

export const shopEvents = {
  purchased: createEventHook<ShopPurchased>()
}

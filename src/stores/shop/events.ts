import type { ShopItemDeclaration, ShopItemKey } from '@shared/shop'
import { createEventHook } from '@/utils/event-hook'

type Change = { from: number; to: number }

export type ShopPurchased = {
  item: ShopItemDeclaration<ShopItemKey>
  balance: Change
  owned: Change
}

export const shopEvents = {
  purchased: createEventHook<ShopPurchased>()
}

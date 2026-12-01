import type { ShopItemDeclaration, ShopItemKey } from '@shared/shop'
import { createEventHook } from '@/utils/event-hook'

export const shopEvents = {
  purchased: createEventHook<ShopItemDeclaration<ShopItemKey>>()
}

import type { ItemKey } from '@shared/items'

export type ShopPurchase = {
  key: ItemKey
  occasion: string
  cost: number
}

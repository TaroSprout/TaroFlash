import { ascendant, longHeldItem, newCardItem, reprieve, reshuffleItem } from '@shared/items'
import { defineListing } from './define.ts'

export { defineListing, type ShopListing } from './define.ts'

export const reprieveListing = defineListing({ item: reprieve, cost: 20 })

export const ascendantListing = defineListing({ item: ascendant, cost: 15 })

export const newCardListing = defineListing({ item: newCardItem, cost: 10 })

export const longHeldListing = defineListing({ item: longHeldItem, cost: 10 })

export const reshuffleListing = defineListing({ item: reshuffleItem, cost: 5 })

export const SHOP_LISTINGS = [
  reprieveListing,
  ascendantListing,
  newCardListing,
  longHeldListing,
  reshuffleListing
] as const

export type ListedItemKey = (typeof SHOP_LISTINGS)[number]['item']['key']

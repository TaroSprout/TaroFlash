import {
  hotHandItem,
  steadyHandItem,
  beginnersLuckItem,
  redemptionItem,
  drawAgainItem,
  gritItem,
  longShotItem,
  consolationItem
} from '@shared/items'
import { defineListing } from './define.ts'

export { defineListing, type ShopListing } from './define.ts'

export const redemptionListing = defineListing({ item: redemptionItem, cost: 15 })

export const hotHandListing = defineListing({ item: hotHandItem, cost: 20 })

export const beginnersLuckListing = defineListing({ item: beginnersLuckItem, cost: 10 })

export const steadyHandListing = defineListing({ item: steadyHandItem, cost: 15 })

export const drawAgainListing = defineListing({ item: drawAgainItem, cost: 10 })

export const gritListing = defineListing({ item: gritItem, cost: 15 })

export const longShotListing = defineListing({ item: longShotItem, cost: 20 })

export const consolationListing = defineListing({ item: consolationItem, cost: 20 })

export const SHOP_LISTINGS = [
  redemptionListing,
  hotHandListing,
  beginnersLuckListing,
  steadyHandListing,
  drawAgainListing,
  gritListing,
  longShotListing,
  consolationListing
] as const

export type ListedItemKey = (typeof SHOP_LISTINGS)[number]['item']['key']

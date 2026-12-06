import {
  hotHandItem,
  steadyHandItem,
  beginnersLuckItem,
  redemptionItem,
  drawAgainItem
} from '@shared/items'
import { defineListing } from './define.ts'

export { defineListing, type ShopListing } from './define.ts'

export const redemptionListing = defineListing({ item: redemptionItem, cost: 20 })

export const hotHandListing = defineListing({ item: hotHandItem, cost: 15 })

export const beginnersLuckListing = defineListing({ item: beginnersLuckItem, cost: 10 })

export const steadyHandListing = defineListing({ item: steadyHandItem, cost: 10 })

export const drawAgainListing = defineListing({ item: drawAgainItem, cost: 5 })

export const SHOP_LISTINGS = [
  redemptionListing,
  hotHandListing,
  beginnersLuckListing,
  steadyHandListing,
  drawAgainListing
] as const

export type ListedItemKey = (typeof SHOP_LISTINGS)[number]['item']['key']

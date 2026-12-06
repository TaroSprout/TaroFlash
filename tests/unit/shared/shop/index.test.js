import { describe, test, expect } from 'vite-plus/test'
import {
  ITEMS,
  hotHandItem,
  longHeldItem,
  newCardItem,
  redemptionItem,
  reshuffleItem
} from '@shared/items'
import {
  SHOP_LISTINGS,
  hotHandListing,
  longHeldListing,
  newCardListing,
  redemptionListing,
  reshuffleListing
} from '@shared/shop'

describe('shop listings', () => {
  test('a redemption costs twenty', () => {
    expect(redemptionListing).toEqual({ item: redemptionItem, cost: 20 })
  })

  test('a hot hand costs fifteen', () => {
    expect(hotHandListing).toEqual({ item: hotHandItem, cost: 15 })
  })

  test('a reshuffle costs five', () => {
    expect(reshuffleListing).toEqual({ item: reshuffleItem, cost: 5 })
  })

  test('a new card costs ten', () => {
    expect(newCardListing).toEqual({ item: newCardItem, cost: 10 })
  })

  test('a long-held costs ten', () => {
    expect(longHeldListing).toEqual({ item: longHeldItem, cost: 10 })
  })

  test('SHOP_LISTINGS lists every listing in order', () => {
    expect(SHOP_LISTINGS).toEqual([
      redemptionListing,
      hotHandListing,
      newCardListing,
      longHeldListing,
      reshuffleListing
    ])
  })

  test.each(SHOP_LISTINGS.map((listing) => [listing.item.key, listing]))(
    '%s costs a positive whole number',
    (_, listing) => {
      expect(Number.isInteger(listing.cost)).toBe(true)
      expect(listing.cost).toBeGreaterThan(0)
    }
  )

  test.each(SHOP_LISTINGS.map((listing) => [listing.item.key, listing]))(
    '%s lists a declared item',
    (_, listing) => {
      expect(ITEMS).toContain(listing.item)
    }
  )

  test('no item is listed twice', () => {
    const keys = SHOP_LISTINGS.map(({ item }) => item.key)

    expect(new Set(keys).size).toBe(keys.length)
  })
})

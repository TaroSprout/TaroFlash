import { describe, test, expect } from 'vite-plus/test'
import {
  ITEMS,
  hotHandItem,
  steadyHandItem,
  beginnersLuckItem,
  redemptionItem,
  drawAgainItem,
  gritItem,
  longShotItem,
  consolationItem
} from '@shared/items'
import {
  SHOP_LISTINGS,
  hotHandListing,
  steadyHandListing,
  beginnersLuckListing,
  redemptionListing,
  drawAgainListing,
  gritListing,
  longShotListing,
  consolationListing
} from '@shared/shop'

describe('shop listings', () => {
  test('a redemption costs fifteen clips', () => {
    expect(redemptionListing).toEqual({ item: redemptionItem, cost: 15 })
  })

  test('a hot hand costs twenty clips', () => {
    expect(hotHandListing).toEqual({ item: hotHandItem, cost: 20 })
  })

  test('a Draw Again costs ten clips a charge', () => {
    expect(drawAgainListing).toEqual({ item: drawAgainItem, cost: 10 })
  })

  test("a Beginner's Luck costs ten clips", () => {
    expect(beginnersLuckListing).toEqual({ item: beginnersLuckItem, cost: 10 })
  })

  test('a Steady Hand costs fifteen clips', () => {
    expect(steadyHandListing).toEqual({ item: steadyHandItem, cost: 15 })
  })

  test('a Grit costs fifteen clips', () => {
    expect(gritListing).toEqual({ item: gritItem, cost: 15 })
  })

  test('a Long Shot costs twenty clips', () => {
    expect(longShotListing).toEqual({ item: longShotItem, cost: 20 })
  })

  test('a Consolation costs twenty clips', () => {
    expect(consolationListing).toEqual({ item: consolationItem, cost: 20 })
  })

  test('SHOP_LISTINGS lists every listing in order', () => {
    expect(SHOP_LISTINGS).toEqual([
      redemptionListing,
      hotHandListing,
      beginnersLuckListing,
      steadyHandListing,
      drawAgainListing,
      gritListing,
      longShotListing,
      consolationListing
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

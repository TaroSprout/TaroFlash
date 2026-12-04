import { describe, test, expect } from 'vite-plus/test'
import { ITEMS, ascendant, reprieve, reshuffleItem } from '@shared/items'
import { SHOP_LISTINGS, ascendantListing, reprieveListing, reshuffleListing } from '@shared/shop'

describe('shop listings', () => {
  test('a reprieve costs twenty', () => {
    expect(reprieveListing).toEqual({ item: reprieve, cost: 20 })
  })

  test('an ascendant costs fifteen', () => {
    expect(ascendantListing).toEqual({ item: ascendant, cost: 15 })
  })

  test('a reshuffle costs five', () => {
    expect(reshuffleListing).toEqual({ item: reshuffleItem, cost: 5 })
  })

  test('SHOP_LISTINGS lists every listing in order', () => {
    expect(SHOP_LISTINGS).toEqual([reprieveListing, ascendantListing, reshuffleListing])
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

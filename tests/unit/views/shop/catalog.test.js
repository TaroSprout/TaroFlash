import { describe, test, expect } from 'vite-plus/test'
import { SHOP_LISTINGS } from '@shared/shop'
import { presentationOf } from '@/components/items'
import { SHOP_CATALOG } from '@/views/shop/catalog'

function entryFor(key) {
  return SHOP_CATALOG.find((candidate) => candidate.key === key)
}

describe('SHOP_CATALOG', () => {
  test('follows the shop listing order', () => {
    expect(SHOP_CATALOG.map((item) => item.key)).toEqual(SHOP_LISTINGS.map(({ item }) => item.key))
  })

  test.each(SHOP_LISTINGS.map((listing) => [listing.item.key, listing]))(
    '%s carries its item declaration',
    (key, listing) => {
      expect(entryFor(key)).toMatchObject(listing.item)
    }
  )

  test.each(SHOP_LISTINGS.map((listing) => [listing.item.key, listing]))(
    '%s carries its listing cost',
    (key, listing) => {
      expect(entryFor(key).cost).toBe(listing.cost)
    }
  )

  test.each(SHOP_LISTINGS.map(({ item }) => [item.key]))(
    '%s carries its item presentation',
    (key) => {
      expect(entryFor(key)).toMatchObject(presentationOf(key))
    }
  )
})

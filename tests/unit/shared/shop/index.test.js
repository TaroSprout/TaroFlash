import { describe, test, expect } from 'vite-plus/test'
import { SHOP_ITEMS, ascendant, reprieve } from '@shared/shop'

describe('shop items', () => {
  test('a reprieve costs twenty', () => {
    expect(reprieve).toEqual({ key: 'reprieve', cost: 20 })
  })

  test('an ascendant costs fifteen', () => {
    expect(ascendant).toEqual({ key: 'ascendant', cost: 15 })
  })

  test('SHOP_ITEMS lists every shop item', () => {
    expect(SHOP_ITEMS).toEqual([reprieve, ascendant])
  })

  test('every item has a unique key', () => {
    const keys = SHOP_ITEMS.map(({ key }) => key)

    expect(new Set(keys).size).toBe(keys.length)
  })

  test.each(SHOP_ITEMS.map((item) => [item.key, item]))(
    '%s costs a positive whole number',
    (_, item) => {
      expect(Number.isInteger(item.cost)).toBe(true)
      expect(item.cost).toBeGreaterThan(0)
    }
  )
})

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

  test('every item has a unique key and a positive integer cost', () => {
    const keys = SHOP_ITEMS.map(({ key }) => key)

    expect(new Set(keys).size).toBe(keys.length)
    expect(SHOP_ITEMS.every(({ cost }) => Number.isInteger(cost) && cost > 0)).toBe(true)
  })
})

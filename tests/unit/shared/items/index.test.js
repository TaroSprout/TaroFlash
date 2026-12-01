import { describe, test, expect } from 'vite-plus/test'
import { ITEMS, ascendant, reprieve } from '@shared/items'

describe('shop items', () => {
  test('a reprieve costs twenty', () => {
    expect(reprieve).toEqual({ key: 'reprieve', cost: 20, max: 99 })
  })

  test('an ascendant costs fifteen', () => {
    expect(ascendant).toEqual({ key: 'ascendant', cost: 15, max: 99 })
  })

  test('ITEMS lists every shop item', () => {
    expect(ITEMS).toEqual([reprieve, ascendant])
  })

  test('every item has a unique key', () => {
    const keys = ITEMS.map(({ key }) => key)

    expect(new Set(keys).size).toBe(keys.length)
  })

  test.each(ITEMS.map((item) => [item.key, item]))(
    '%s costs a positive whole number',
    (_, item) => {
      expect(Number.isInteger(item.cost)).toBe(true)
      expect(item.cost).toBeGreaterThan(0)
    }
  )
})

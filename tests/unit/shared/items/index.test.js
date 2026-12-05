import { describe, test, expect } from 'vite-plus/test'
import { ITEMS, ascendant, longHeldItem, newCardItem, reprieve, reshuffleItem } from '@shared/items'

describe('items', () => {
  test('a reprieve holds up to ninety-nine', () => {
    expect(reprieve).toEqual({ key: 'reprieve', max: 99 })
  })

  test('an ascendant holds up to ninety-nine', () => {
    expect(ascendant).toEqual({ key: 'ascendant', max: 99 })
  })

  test('a New card charge holds up to ten', () => {
    expect(newCardItem).toEqual({ key: 'new_card', max: 10 })
  })

  test('a Long-held charge holds up to ten', () => {
    expect(longHeldItem).toEqual({ key: 'long_held', max: 10 })
  })

  test('a Draw Again charge holds up to ten', () => {
    expect(reshuffleItem).toEqual({ key: 'reshuffle', max: 10 })
  })

  test('ITEMS lists every item', () => {
    expect(ITEMS).toEqual([reprieve, ascendant, newCardItem, longHeldItem, reshuffleItem])
  })

  test('every item has a unique key', () => {
    const keys = ITEMS.map(({ key }) => key)

    expect(new Set(keys).size).toBe(keys.length)
  })

  test.each(ITEMS.map((item) => [item.key, item]))(
    '%s holds a positive whole number at most',
    (_, item) => {
      expect(Number.isInteger(item.max)).toBe(true)
      expect(item.max).toBeGreaterThan(0)
    }
  )

  test.each(ITEMS.map((item) => [item.key, item]))('%s carries no price', (_, item) => {
    expect(item).not.toHaveProperty('cost')
  })
})

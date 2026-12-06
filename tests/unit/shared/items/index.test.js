import { describe, test, expect } from 'vite-plus/test'
import {
  ITEMS,
  hotHandItem,
  longHeldItem,
  newCardItem,
  redemptionItem,
  reshuffleItem
} from '@shared/items'

describe('items', () => {
  test('a redemption holds up to ninety-nine', () => {
    expect(redemptionItem).toEqual({ key: 'redemption', max: 99 })
  })

  test('a hot hand holds up to ninety-nine', () => {
    expect(hotHandItem).toEqual({ key: 'hot_hand', max: 99 })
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
    expect(ITEMS).toEqual([redemptionItem, hotHandItem, newCardItem, longHeldItem, reshuffleItem])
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

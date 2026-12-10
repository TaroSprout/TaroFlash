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

describe('items', () => {
  test('a redemption holds up to ninety-nine', () => {
    expect(redemptionItem).toEqual({ key: 'redemption', max: 10 })
  })

  test('a hot hand holds up to ten', () => {
    expect(hotHandItem).toEqual({ key: 'hot_hand', max: 10 })
  })

  test("a Beginner's Luck charge holds up to ten", () => {
    expect(beginnersLuckItem).toEqual({ key: 'beginners_luck', max: 10 })
  })

  test('a Steady Hand charge holds up to ten', () => {
    expect(steadyHandItem).toEqual({ key: 'steady_hand', max: 10 })
  })

  test('a Draw Again charge holds up to ten', () => {
    expect(drawAgainItem).toEqual({ key: 'draw_again', max: 10 })
  })

  test('a Grit charge holds up to ten', () => {
    expect(gritItem).toEqual({ key: 'grit', max: 10 })
  })

  test('a Long Shot charge holds up to ten', () => {
    expect(longShotItem).toEqual({ key: 'long_shot', max: 10 })
  })

  test('a Consolation charge holds up to ten', () => {
    expect(consolationItem).toEqual({ key: 'consolation', max: 10 })
  })

  test('ITEMS lists every item', () => {
    expect(ITEMS).toEqual([
      redemptionItem,
      hotHandItem,
      beginnersLuckItem,
      steadyHandItem,
      drawAgainItem,
      gritItem,
      longShotItem,
      consolationItem
    ])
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

import { describe, test, expect } from 'vite-plus/test'
import { defineShopItem } from '@shared/shop'

describe('defineShopItem', () => {
  test('returns the item it was given', () => {
    const item = { key: 'example', cost: 5 }

    expect(defineShopItem(item)).toBe(item)
  })
})

import { describe, test, expect } from 'vite-plus/test'
import { defineItem } from '@shared/items'

describe('defineItem', () => {
  test('returns the item it was given', () => {
    const item = { key: 'example', cost: 5, max: 3 }

    expect(defineItem(item)).toBe(item)
  })
})

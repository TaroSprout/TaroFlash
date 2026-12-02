import { describe, test, expect } from 'vite-plus/test'
import { defineListing } from '@shared/shop'

describe('defineListing', () => {
  test('returns the listing it was given', () => {
    const listing = { item: { key: 'example', max: 3 }, cost: 5 }

    expect(defineListing(listing)).toBe(listing)
  })
})

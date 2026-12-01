import { describe, test, expect } from 'vite-plus/test'
import { SHOP_ITEMS } from '@shared/shop'
import { ownedCountOf } from '@/views/shop/owned-counts'

describe('ownedCountOf', () => {
  test.each(SHOP_ITEMS.map((item) => [item.key]))('reports zero owned for %s', (key) => {
    expect(ownedCountOf(key)).toBe(0)
  })
})

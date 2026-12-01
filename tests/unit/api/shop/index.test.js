import { describe, test, expect, vi } from 'vite-plus/test'

vi.mock('@/api/shop/db', () => ({
  fetchOwnedItems: vi.fn(),
  buyItems: vi.fn()
}))

import * as shopApi from '@/api/shop'

describe('@/api/shop barrel', () => {
  test.each(['useOwnedItemsQuery', 'useBuyItemsMutation'])('exports %s', (name) => {
    expect(shopApi[name]).toBeTypeOf('function')
  })

  test.each(['fetchOwnedItems', 'buyItems'])('does not export the raw db call %s', (name) => {
    expect(shopApi).not.toHaveProperty(name)
  })
})

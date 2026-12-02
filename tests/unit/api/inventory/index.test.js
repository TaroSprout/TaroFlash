import { describe, test, expect, vi } from 'vite-plus/test'

vi.mock('@/api/inventory/db', () => ({
  fetchOwnedItems: vi.fn(),
  parseOwned: vi.fn()
}))

import * as inventoryApi from '@/api/inventory'

describe('@/api/inventory barrel', () => {
  test.each(['useOwnedItemsQuery', 'ownedItemsKey', 'parseOwned'])('exports %s', (name) => {
    expect(inventoryApi[name]).toBeTypeOf('function')
  })

  test.each(['fetchOwnedItems'])('does not export the raw db call %s', (name) => {
    expect(inventoryApi).not.toHaveProperty(name)
  })
})

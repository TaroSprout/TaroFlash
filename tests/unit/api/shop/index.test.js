import { describe, test, expect, vi } from 'vite-plus/test'

vi.mock('@/api/shop/db', () => ({
  buyItems: vi.fn()
}))

import * as shopApi from '@/api/shop'

describe('@/api/shop barrel', () => {
  test.each(['useBuyItemsMutation'])('exports %s', (name) => {
    expect(shopApi[name]).toBeTypeOf('function')
  })

  test.each(['buyItems'])('does not export the raw db call %s', (name) => {
    expect(shopApi).not.toHaveProperty(name)
  })
})

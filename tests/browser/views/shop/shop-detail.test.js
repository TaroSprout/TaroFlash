import '@/styles/main.css'

import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { h } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import ShopDetailComponent from '@/views/shop/shop-detail.vue'
import { ShopDetail } from '@tests/support/views/shop/sections/shop-detail/shop-detail'
import { SHOP_CATALOG } from '@/views/shop/catalog'

vi.mock('@/stores/shop', () => ({
  useShopStore: () => ({
    canAfford: () => true,
    canBuy: () => true,
    buy: () => true
  }),
  shopEvents: { purchased: { on: () => () => {} } }
}))

vi.mock('@/stores/inventory', () => ({ useInventoryStore: () => ({ ownedCountOf: () => 0 }) }))

const [REPRIEVE, ASCENDANT] = SHOP_CATALOG

let mounted

function buttonOffsetFor(item) {
  mounted = ShopDetail.mount_within(
    {
      render: () =>
        h('div', { style: 'display: flex; align-items: flex-start; height: 640px' }, [
          h(ShopDetailComponent, { item })
        ])
    },
    {
      global: { plugins: [createTestingPinia({ createSpy: vi.fn })] },
      attachTo: document.body
    }
  )

  const detail = mounted.root.element.getBoundingClientRect()
  const button = mounted.buy_button.root.element.getBoundingClientRect()
  mounted.unmount()
  mounted = undefined

  return { gap: detail.bottom - button.bottom, top: button.top }
}

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

describe('shop-detail layout', () => {
  test('the buy button sits at the bottom of the column', () => {
    expect(buttonOffsetFor(REPRIEVE).gap).toBe(0)
  })

  test('the buy button holds its place whatever the description length', () => {
    expect(buttonOffsetFor(ASCENDANT).top).toBe(buttonOffsetFor(REPRIEVE).top)
  })
})

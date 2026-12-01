import '@/styles/main.css'

import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { h } from 'vue'
import { mount } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import { testidEl } from '@tests/helpers/testid-el'
import ShopDetail from '@/views/shop/shop-detail.vue'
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

let wrapper

function buttonOffsetFor(item) {
  wrapper = mount(
    {
      render: () =>
        h('div', { style: 'display: flex; align-items: flex-start; height: 640px' }, [
          h(ShopDetail, { item })
        ])
    },
    {
      global: { plugins: [createTestingPinia({ createSpy: vi.fn })] },
      attachTo: document.body
    }
  )

  const detail = testidEl(wrapper, 'shop-detail').element.getBoundingClientRect()
  const button = testidEl(wrapper, 'shop-buy-button').element.getBoundingClientRect()
  wrapper.unmount()
  wrapper = undefined

  return { gap: detail.bottom - button.bottom, top: button.top }
}

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
})

describe('shop-detail layout', () => {
  test('the buy button sits at the bottom of the column', () => {
    expect(buttonOffsetFor(REPRIEVE).gap).toBe(0)
  })

  test('the buy button holds its place whatever the description length', () => {
    expect(buttonOffsetFor(ASCENDANT).top).toBe(buttonOffsetFor(REPRIEVE).top)
  })
})

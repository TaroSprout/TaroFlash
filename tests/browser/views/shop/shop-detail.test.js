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

function layoutFor(item, height = 640) {
  mounted = ShopDetail.mount_within(
    {
      render: () =>
        h('div', { style: `display: flex; align-items: flex-start; height: ${height}px` }, [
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
  const card = mounted.card.element.getBoundingClientRect()
  const { rotate, boxShadow } = getComputedStyle(mounted.powerup_card.face.element)
  const face = { rotate, boxShadow }
  mounted.unmount()
  mounted = undefined

  return { detail, button, card, face }
}

function buttonOffsetFor(item) {
  const { detail, button } = layoutFor(item)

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

  test('the card shrinks so the whole column fits a short frame', () => {
    const tall = layoutFor(REPRIEVE)
    const short = layoutFor(REPRIEVE, 420)

    expect(short.button.bottom - short.detail.top).toBeLessThanOrEqual(420)
    expect(short.card.height).toBeLessThan(tall.card.height)
    expect(short.card.width / short.card.height).toBeCloseTo(7 / 8, 2)
  })

  test('the card rests tilted on a shadow', () => {
    const { face } = layoutFor(REPRIEVE)

    expect(face.rotate).toBe('-1.5deg')
    expect(face.boxShadow).not.toBe('none')
    expect(face.boxShadow).not.toMatch(/ 0px 0px 0px 0px$/)
  })
})

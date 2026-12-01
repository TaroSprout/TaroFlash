import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { testidEl } from '@tests/helpers/testid-el'
import ShopBuyButton from '@/views/shop/shop-buy-button.vue'
import { SHOP_CATALOG } from '@/views/shop/catalog'

const shopStore = vi.hoisted(() => ({
  canAfford: vi.fn(() => true),
  buy: vi.fn()
}))

vi.mock('@/stores/shop', () => ({ useShopStore: () => shopStore }))

vi.mock('@/platform/media-query', () => ({
  useMediaQuery: () => ({ value: false }),
  useMatchMedia: () => ({ value: false })
}))

const [REPRIEVE, ASCENDANT] = SHOP_CATALOG

function mountButton(item = REPRIEVE) {
  return mount(ShopBuyButton, { props: { item } })
}

beforeEach(() => {
  shopStore.canAfford.mockReset().mockReturnValue(true)
  shopStore.buy.mockReset()
})

describe('ShopBuyButton', () => {
  test('carries the item price on its badge', () => {
    const button = mountButton(ASCENDANT)

    expect(button.attributes('data-palette')).toBe('yellow')
    expect(testidEl(button, 'ui-kit-paperclips__amount').text()).toBe(String(ASCENDANT.cost))
  })

  test('is enabled when the member can afford the item', () => {
    const button = mountButton()

    expect(shopStore.canAfford).toHaveBeenCalledWith(REPRIEVE)
    expect(button.attributes('aria-disabled')).toBeUndefined()
  })

  test('pressing it while unaffordable buys nothing', async () => {
    shopStore.canAfford.mockReturnValue(false)
    const button = mountButton()

    await button.trigger('click')

    expect(shopStore.buy).not.toHaveBeenCalled()
  })

  test('is disabled when the member cannot afford the item', () => {
    shopStore.canAfford.mockReturnValue(false)

    expect(mountButton().attributes('aria-disabled')).toBe('true')
  })

  test('pressing it buys the item', async () => {
    const button = mountButton()

    await button.trigger('click')

    expect(shopStore.buy).toHaveBeenCalledExactlyOnceWith(REPRIEVE)
  })
})

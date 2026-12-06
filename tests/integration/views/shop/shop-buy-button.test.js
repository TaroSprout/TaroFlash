import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { ShopBuyButton } from '@tests/support/views/shop/sections/shop-buy-button/shop-buy-button'
import { SHOP_CATALOG } from '@/views/shop/catalog'

const shopStore = vi.hoisted(() => ({
  canBuy: vi.fn(() => true),
  buy: vi.fn()
}))

vi.mock('@/stores/shop', () => ({ useShopStore: () => shopStore }))

vi.mock('@/platform/media-query', () => ({
  useMediaQuery: () => ({ value: false }),
  useMatchMedia: () => ({ value: false })
}))

const [REDEMPTION, HOT_HAND] = SHOP_CATALOG

function mountButton(item = REDEMPTION) {
  return ShopBuyButton.mount({ props: { item } })
}

beforeEach(() => {
  shopStore.canBuy.mockReset().mockReturnValue(true)
  shopStore.buy.mockReset()
})

describe('ShopBuyButton', () => {
  test('carries the item price on its badge', () => {
    const button = mountButton(HOT_HAND)

    expect(button.attr('data-palette')).toBe('yellow')
    expect(button.price.amount.text()).toBe(String(HOT_HAND.cost))
  })

  test('is enabled when the member can buy the item', () => {
    const button = mountButton()

    expect(shopStore.canBuy).toHaveBeenCalledWith(REDEMPTION)
    expect(button.attr('aria-disabled')).toBeUndefined()
  })

  test('pressing it while the item cannot be bought buys nothing', async () => {
    shopStore.canBuy.mockReturnValue(false)
    const button = mountButton()

    await button.trigger('click')

    expect(shopStore.buy).not.toHaveBeenCalled()
  })

  test('is disabled when the item cannot be bought', () => {
    shopStore.canBuy.mockReturnValue(false)

    expect(mountButton().attr('aria-disabled')).toBe('true')
  })

  test('pressing it buys the item', async () => {
    const button = mountButton()

    await button.trigger('click')

    expect(shopStore.buy).toHaveBeenCalledExactlyOnceWith(REDEMPTION)
  })
})

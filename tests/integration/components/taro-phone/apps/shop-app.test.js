import { describe, test, expect, vi } from 'vite-plus/test'
import { ShopApp } from '@tests/support/components/taro-phone/apps/shop-app/shop-app.js'

vi.mock('@/platform/media-query', () => ({
  useMediaQuery: () => ({ value: false }),
  useMatchMedia: () => ({ value: false })
}))

const { mockOpenApp, mockShopModalOpen } = vi.hoisted(() => ({
  mockOpenApp: vi.fn(),
  mockShopModalOpen: vi.fn()
}))

vi.mock('@/stores/taro-phone', () => ({
  useTaroPhoneStore: () => ({ openApp: mockOpenApp })
}))

vi.mock('@/overlay/modals', async (importOriginal) => ({
  ...(await importOriginal()),
  openModal: mockShopModalOpen
}))

describe('ShopApp — openApp wiring', () => {
  test('pressing the app launches the shop modal through phone.openApp', async () => {
    const app = ShopApp.mount()
    await app.button.trigger('click')

    expect(mockShopModalOpen).toHaveBeenCalledExactlyOnceWith('shop')
    expect(mockOpenApp).toHaveBeenCalledExactlyOnceWith()
  })
})

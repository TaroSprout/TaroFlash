import { describe, test, expect, vi } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import ShopApp from '@/components/taro-phone/apps/shop-app.vue'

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
    const wrapper = mount(ShopApp)
    await wrapper.find('[data-testid="phone-app"]').trigger('click')

    expect(mockShopModalOpen).toHaveBeenCalledExactlyOnceWith('shop')
    expect(mockOpenApp).toHaveBeenCalledExactlyOnceWith()
  })
})

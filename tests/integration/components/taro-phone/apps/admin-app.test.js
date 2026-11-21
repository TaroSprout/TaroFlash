import { describe, test, expect, vi } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import AdminApp from '@/components/taro-phone/apps/admin-app.vue'

vi.mock('@/platform/media-query', () => ({
  useMediaQuery: () => ({ value: false }),
  useMatchMedia: () => ({ value: false })
}))

const { mockOpenApp, mockAdminModalOpen } = vi.hoisted(() => ({
  mockOpenApp: vi.fn(),
  mockAdminModalOpen: vi.fn()
}))

vi.mock('@/stores/taro-phone', () => ({
  useTaroPhoneStore: () => ({ openApp: mockOpenApp })
}))

vi.mock('@/overlay/modals', async (importOriginal) => ({
  ...(await importOriginal()),
  openModal: mockAdminModalOpen
}))

describe('AdminApp — openApp wiring', () => {
  test('pressing the app launches the admin modal through phone.openApp', async () => {
    const modal_result = Promise.resolve(undefined)
    mockAdminModalOpen.mockReturnValueOnce(modal_result)

    const wrapper = mount(AdminApp)
    await wrapper.find('[data-testid="phone-app"]').trigger('click')

    expect(mockAdminModalOpen).toHaveBeenCalledExactlyOnceWith('admin')
    expect(mockOpenApp).toHaveBeenCalledWith(modal_result)
  })
})

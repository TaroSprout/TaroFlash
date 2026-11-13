import { describe, test, expect, vi } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import AdminApp from '@/components/taro-phone/apps/admin-app.vue'
import { motionStoreStub } from '@tests/fixtures/motion'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

vi.mock('@/composables/ui/media-query', () => ({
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

vi.mock('@/composables/admin/use-admin-modal', () => ({
  useAdminModal: () => ({ open: mockAdminModalOpen })
}))

describe('AdminApp — openApp wiring', () => {
  test('pressing the app launches the admin modal through phone.openApp', async () => {
    const modal_result = { response: Promise.resolve(undefined) }
    mockAdminModalOpen.mockReturnValueOnce(modal_result)

    const wrapper = mount(AdminApp)
    await wrapper.find('[data-testid="phone-app"]').trigger('click')

    expect(mockAdminModalOpen).toHaveBeenCalledOnce()
    expect(mockOpenApp).toHaveBeenCalledWith(modal_result)
  })
})

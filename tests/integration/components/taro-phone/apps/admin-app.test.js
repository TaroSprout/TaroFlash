import { describe, test, expect, vi } from 'vite-plus/test'
import { AdminApp } from '@tests/support/components/taro-phone/apps/admin-app/admin-app.js'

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
    const app = AdminApp.mount()
    await app.button.trigger('click')

    expect(mockAdminModalOpen).toHaveBeenCalledExactlyOnceWith('admin')
    expect(mockOpenApp).toHaveBeenCalledExactlyOnceWith()
  })
})

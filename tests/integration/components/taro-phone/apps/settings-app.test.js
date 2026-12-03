import { describe, test, expect, vi } from 'vite-plus/test'
import { SettingsApp } from '@tests/support/components/taro-phone/apps/settings-app/settings-app.js'

vi.mock('@/platform/media-query', () => ({
  useMatchMedia: () => ({ value: false })
}))

const { mockOpenApp, mockSettingsModalOpen } = vi.hoisted(() => ({
  mockOpenApp: vi.fn(),
  mockSettingsModalOpen: vi.fn()
}))

vi.mock('@/stores/taro-phone', () => ({
  useTaroPhoneStore: () => ({ openApp: mockOpenApp })
}))

vi.mock('@/overlay/modals', async (importOriginal) => ({
  ...(await importOriginal()),
  openModal: mockSettingsModalOpen
}))

describe('SettingsApp — openApp wiring', () => {
  test('pressing the app launches the settings modal through phone.openApp', async () => {
    const app = SettingsApp.mount()
    await app.button.trigger('click')

    expect(mockSettingsModalOpen).toHaveBeenCalledExactlyOnceWith('settings')
    expect(mockOpenApp).toHaveBeenCalledExactlyOnceWith()
  })
})

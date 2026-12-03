import { describe, test, expect, vi } from 'vite-plus/test'
import { FeedbackApp } from '@tests/support/components/taro-phone/apps/feedback-app/feedback-app.js'

vi.mock('@/platform/media-query', () => ({
  useMediaQuery: () => ({ value: false }),
  useMatchMedia: () => ({ value: false })
}))

const { mockOpenApp, mockFeedbackModalOpen } = vi.hoisted(() => ({
  mockOpenApp: vi.fn(),
  mockFeedbackModalOpen: vi.fn()
}))

vi.mock('@/stores/taro-phone', () => ({
  useTaroPhoneStore: () => ({ openApp: mockOpenApp })
}))

vi.mock('@/overlay/modals', async (importOriginal) => ({
  ...(await importOriginal()),
  openModal: mockFeedbackModalOpen
}))

describe('FeedbackApp — openApp wiring', () => {
  test('pressing the app launches the feedback modal through phone.openApp', async () => {
    const app = FeedbackApp.mount()
    await app.button.trigger('click')

    expect(mockFeedbackModalOpen).toHaveBeenCalledExactlyOnceWith('feedback')
    expect(mockOpenApp).toHaveBeenCalledExactlyOnceWith()
  })
})

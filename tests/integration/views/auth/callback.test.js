import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  consumeOAuthPopupFlag: vi.fn(),
  isNewAccountSession: vi.fn(),
  trackSignupCompleted: vi.fn()
}))

vi.mock('@/supabase-client', () => ({
  supabase: { auth: { getSession: mocks.getSession } }
}))

vi.mock('@/stores/session', async () => {
  const { defineStore } = await import('pinia')
  return {
    useSessionStore: defineStore('sessionStore', () => ({ onAuthenticated: () => {} }))
  }
})

vi.mock('@/api/session', () => ({
  isNewAccountSession: mocks.isNewAccountSession
}))

vi.mock('@/platform/auth', () => ({
  consumeOAuthPopupFlag: mocks.consumeOAuthPopupFlag
}))

vi.mock('@/composables/tracking', () => ({
  useTracking: () => ({ trackSignupCompleted: mocks.trackSignupCompleted })
}))

import { CallbackView } from '@tests/support/views/auth/callback-view'
import { useSessionStore } from '@/stores/session'

const options = () => ({
  global: { plugins: [createTestingPinia({ createSpy: vi.fn })] }
})

describe('auth/callback', () => {
  let closeSpy

  beforeEach(() => {
    mocks.getSession.mockReset()
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: null })
    mocks.consumeOAuthPopupFlag.mockReset()
    mocks.isNewAccountSession.mockReset().mockResolvedValue(false)
    mocks.trackSignupCompleted.mockReset()
    closeSpy = vi.spyOn(window, 'close').mockImplementation(() => {})
  })

  afterEach(() => {
    closeSpy.mockRestore()
  })

  test('awaits getSession on mount', async () => {
    mocks.consumeOAuthPopupFlag.mockReturnValue(false)
    CallbackView.mount(options())
    await flushPromises()
    expect(mocks.getSession).toHaveBeenCalledTimes(1)
  })

  test('closes the window when consumeOAuthPopupFlag returns true', async () => {
    mocks.consumeOAuthPopupFlag.mockReturnValue(true)
    CallbackView.mount(options())
    await flushPromises()
    expect(closeSpy).toHaveBeenCalledTimes(1)
  })

  test('hands off to onAuthenticated once on the redirect leg', async () => {
    mocks.consumeOAuthPopupFlag.mockReturnValue(false)
    CallbackView.mount(options())
    const session = useSessionStore()
    await flushPromises()
    expect(session.onAuthenticated).toHaveBeenCalledOnce()
    expect(closeSpy).not.toHaveBeenCalled()
  })

  test('does not call onAuthenticated when the popup flow closes the window', async () => {
    mocks.consumeOAuthPopupFlag.mockReturnValue(true)
    CallbackView.mount(options())
    const session = useSessionStore()
    await flushPromises()
    expect(session.onAuthenticated).not.toHaveBeenCalled()
  })

  test('popup leg never checks isNewAccountSession or fires Signup Completed — the opener owns that', async () => {
    mocks.consumeOAuthPopupFlag.mockReturnValue(true)
    mocks.isNewAccountSession.mockResolvedValue(true)
    CallbackView.mount(options())
    await flushPromises()
    expect(mocks.isNewAccountSession).not.toHaveBeenCalled()
    expect(mocks.trackSignupCompleted).not.toHaveBeenCalled()
  })

  test('redirect leg fires Signup Completed when isNewAccountSession() resolves true', async () => {
    mocks.consumeOAuthPopupFlag.mockReturnValue(false)
    mocks.isNewAccountSession.mockResolvedValue(true)
    CallbackView.mount(options())
    await flushPromises()
    expect(mocks.trackSignupCompleted).toHaveBeenCalledOnce()
  })

  test('redirect leg does NOT fire Signup Completed when isNewAccountSession() resolves false — a returning account', async () => {
    mocks.consumeOAuthPopupFlag.mockReturnValue(false)
    mocks.isNewAccountSession.mockResolvedValue(false)
    CallbackView.mount(options())
    await flushPromises()
    expect(mocks.trackSignupCompleted).not.toHaveBeenCalled()
  })
})

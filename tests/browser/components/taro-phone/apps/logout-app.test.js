import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { motionStoreStub } from '@tests/fixtures/motion'
import { LogoutApp } from '@tests/support/components/taro-phone/apps/logout-app/logout-app.js'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

vi.mock('@/platform/media-query', () => ({
  useMatchMedia: () => ({ value: false })
}))

// alertResponse holds a resolve fn so each test controls whether the user
// confirms or cancels the logout alert.
const { mockAlertWarn, mockLogout, alertResponse } = vi.hoisted(() => {
  let _resolve = null
  const alertResponse = {
    resolve: (val) => _resolve?.(val),
    _setResolve: (fn) => {
      _resolve = fn
    }
  }
  return { mockAlertWarn: vi.fn(), mockLogout: vi.fn(), alertResponse }
})

vi.mock('@/composables/alert', () => ({
  useAlert: () => ({ warn: mockAlertWarn })
}))

vi.mock('@/stores/session', () => ({
  useSessionStore: () => ({ logout: mockLogout })
}))

const { mockPhoneClose } = vi.hoisted(() => ({ mockPhoneClose: vi.fn() }))

vi.mock('@/stores/taro-phone', () => ({
  useTaroPhoneStore: () => ({ close: mockPhoneClose })
}))

function makeWrapper() {
  return LogoutApp.mount()
}

beforeEach(() => {
  mockAlertWarn.mockReset()
  mockLogout.mockReset()
  mockPhoneClose.mockReset()
  mockAlertWarn.mockImplementation(() => ({
    response: new Promise((resolve) => alertResponse._setResolve(resolve))
  }))
})

describe('LogoutApp — confirm flow', () => {
  test('clicking shows a confirm alert', async () => {
    const app = makeWrapper()
    await app.button.trigger('click')
    expect(mockAlertWarn).toHaveBeenCalledOnce()
  })

  test('closes the phone before showing the confirm alert', async () => {
    const app = makeWrapper()

    await app.button.trigger('click')

    expect(mockPhoneClose).toHaveBeenCalledOnce()
    expect(mockPhoneClose.mock.invocationCallOrder[0]).toBeLessThan(
      mockAlertWarn.mock.invocationCallOrder[0]
    )
  })

  test('confirming the alert calls session.logout()', async () => {
    const app = makeWrapper()
    await app.button.trigger('click')

    alertResponse.resolve(true)
    await flushPromises()

    expect(mockLogout).toHaveBeenCalledOnce()
  })

  test('cancelling the alert does not call session.logout()', async () => {
    const app = makeWrapper()
    await app.button.trigger('click')

    alertResponse.resolve(false)
    await flushPromises()

    expect(mockLogout).not.toHaveBeenCalled()
  })
})

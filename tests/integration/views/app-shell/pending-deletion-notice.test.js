import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { shallowMount, flushPromises, config } from '@vue/test-utils'
import PendingDeletionNotice from '@/views/app-shell/pending-deletion-notice.vue'

const { mockMember, mockSession, mockNotice, mockQueryCache, mockRouterPush, mockRestoreAccount } =
  vi.hoisted(() => ({
    mockMember: { delete_at: null, pending_deletion: false },
    mockSession: { logout: vi.fn() },
    mockNotice: {
      warn: vi.fn(),
      error: vi.fn(),
      success: vi.fn(),
      removeNotice: vi.fn()
    },
    mockQueryCache: { invalidateQueries: vi.fn(), remove: vi.fn() },
    mockRouterPush: vi.fn(),
    mockRestoreAccount: vi.fn()
  }))

vi.mock('@pinia/colada', () => ({ useQueryCache: () => mockQueryCache }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: mockRouterPush }) }))
vi.mock('@/i18n', () => ({ currentLocale: () => 'en-us' }))
vi.mock('@/api/session', () => ({ restoreAccount: mockRestoreAccount }))
vi.mock('@/stores/member', () => ({ useMemberStore: () => mockMember }))
vi.mock('@/stores/session', () => ({ useSessionStore: () => mockSession }))
vi.mock('@/stores/notice-store', () => ({ useNoticeStore: () => mockNotice }))
vi.mock('@/utils/logger', () => ({ default: { error: vi.fn() } }))

let wrapper

const t = (key) => config.global.plugins[0].global.t(key)

function mountNotice() {
  wrapper = shallowMount(PendingDeletionNotice)
  return wrapper
}

function openedOptions() {
  return mockNotice.warn.mock.calls[0][1]
}

function action(label) {
  return openedOptions().actions.find((a) => a.label === label)
}

beforeEach(() => {
  mockMember.delete_at = null
  mockMember.pending_deletion = false
  mockSession.logout.mockReset()
  mockNotice.warn.mockReset()
  mockNotice.error.mockReset()
  mockNotice.success.mockReset()
  mockNotice.removeNotice.mockReset()
  mockQueryCache.invalidateQueries.mockReset().mockResolvedValue(undefined)
  mockQueryCache.remove.mockReset()
  mockRouterPush.mockReset()
  mockRestoreAccount.mockReset().mockResolvedValue(undefined)

  let idCounter = 0
  mockNotice.warn.mockImplementation((message, options) => ({
    id: `notice-${idCounter++}`,
    message,
    ...options
  }))
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
})

describe('PendingDeletionNotice', () => {
  describe('on mount', () => {
    test('opens exactly one panel notice', () => {
      mountNotice()

      expect(mockNotice.warn).toHaveBeenCalledOnce()
    })

    test('opens a persistent, non-closable warn panel with the heading key', () => {
      mockMember.delete_at = '2026-08-05T00:00:00Z'

      mountNotice()

      expect(mockNotice.warn).toHaveBeenCalledWith(
        t('pending-deletion-notice.heading'),
        expect.objectContaining({ variant: 'panel', persist: true, closable: false })
      )
    })
  })

  describe('on unmount', () => {
    test('removes the panel notice it opened', () => {
      mountNotice()
      const opened = mockNotice.warn.mock.results[0].value

      wrapper.unmount()
      wrapper = undefined

      expect(mockNotice.removeNotice).toHaveBeenCalledOnce()
      expect(mockNotice.removeNotice).toHaveBeenCalledWith(opened)
    })

    test('does not remove the panel again when it was already dismissed', () => {
      mountNotice()
      openedOptions().onDismiss()

      wrapper.unmount()
      wrapper = undefined

      expect(mockNotice.removeNotice).not.toHaveBeenCalled()
    })
  })

  describe('onDismiss', () => {
    test('signs the member out when dismissed while still pending', () => {
      mockMember.pending_deletion = true
      mountNotice()

      openedOptions().onDismiss()

      expect(mockSession.logout).toHaveBeenCalledOnce()
    })

    test('does not sign out when pending_deletion is already false', () => {
      mockMember.pending_deletion = false
      mountNotice()

      openedOptions().onDismiss()

      expect(mockSession.logout).not.toHaveBeenCalled()
    })
  })

  describe('recover action', () => {
    test('invalidates the query cache and awaits it before navigating to the dashboard', async () => {
      const callOrder = []
      mockQueryCache.invalidateQueries.mockImplementationOnce(async () => {
        callOrder.push('invalidate')
      })
      mockRouterPush.mockImplementationOnce(() => callOrder.push('navigate'))
      mountNotice()

      await action(t('pending-deletion-notice.recover-button')).onClick()

      expect(mockRestoreAccount).toHaveBeenCalledOnce()
      expect(callOrder).toEqual(['invalidate', 'navigate'])
      expect(mockRouterPush).toHaveBeenCalledWith({ name: 'dashboard' })
    })

    test('invalidates only, never removes cache entries', async () => {
      mountNotice()

      await action(t('pending-deletion-notice.recover-button')).onClick()

      expect(mockQueryCache.remove).not.toHaveBeenCalled()
    })

    test('closes the panel and shows a success notice', async () => {
      mountNotice()

      await action(t('pending-deletion-notice.recover-button')).onClick()

      expect(mockNotice.removeNotice).toHaveBeenCalledOnce()
      expect(mockNotice.success).toHaveBeenCalledWith(t('toast.success.account-restored'))
    })

    test('does not remove the panel a second time on unmount after recovering', async () => {
      mountNotice()
      await action(t('pending-deletion-notice.recover-button')).onClick()
      await flushPromises()

      wrapper.unmount()
      wrapper = undefined

      expect(mockNotice.removeNotice).toHaveBeenCalledOnce()
    })

    test('does not sign the member out on success', async () => {
      mountNotice()

      await action(t('pending-deletion-notice.recover-button')).onClick()

      expect(mockSession.logout).not.toHaveBeenCalled()
    })

    test('shows an error notice and does not navigate when restoreAccount rejects', async () => {
      mockRestoreAccount.mockRejectedValueOnce(new Error('grace period expired'))
      mountNotice()

      await action(t('pending-deletion-notice.recover-button')).onClick()

      expect(mockNotice.error).toHaveBeenCalledWith(t('toast.error.account-restore-failed'))
      expect(mockQueryCache.invalidateQueries).not.toHaveBeenCalled()
      expect(mockNotice.removeNotice).not.toHaveBeenCalled()
      expect(mockRouterPush).not.toHaveBeenCalled()
    })
  })

  describe('sign-out action', () => {
    test('logs the member out and closes on click', () => {
      mountNotice()
      const signOut = action(t('pending-deletion-notice.sign-out-button'))

      signOut.onClick()

      expect(mockSession.logout).toHaveBeenCalledOnce()
      expect(signOut.closesOnClick).toBe(true)
    })
  })
})

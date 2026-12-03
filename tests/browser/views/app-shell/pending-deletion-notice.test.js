import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { flushPromises, config } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import { defineComponent, h, useAttrs } from 'vue'
import PendingDeletionNoticeComponent from '@/views/app-shell/pending-deletion-notice.vue'
import NoticePanel from '@/components/ui-kit/notice/panel.vue'
import NoticeToast from '@/components/ui-kit/notice/toast.vue'
import { PendingDeletionNotice } from '@tests/support/views/app-shell/sections/pending-deletion-notice/pending-deletion-notice'
import { useNoticeStore } from '@/stores/notice-store'
import { mountOverlayLayers, removeOverlayLayers } from '@tests/helpers/overlay-layers'

const { mockLogout, mockQueryCache, mockRouterPush, mockRestoreAccount } = vi.hoisted(() => ({
  mockLogout: vi.fn(),
  mockQueryCache: { invalidateQueries: vi.fn(), remove: vi.fn() },
  mockRouterPush: vi.fn(),
  mockRestoreAccount: vi.fn()
}))

vi.mock('@pinia/colada', () => ({ useQueryCache: () => mockQueryCache }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: mockRouterPush }) }))
vi.mock('@/api/session', () => ({ restoreAccount: mockRestoreAccount }))
vi.mock('@/utils/logger', () => ({ default: { error: vi.fn() } }))
vi.mock('@/sfx/bus', () => ({ emitSfx: vi.fn() }))
vi.mock('@/stores/motion', () => ({ useMotionStore: () => ({ factors: { duration: 1 } }) }))

vi.mock('@/stores/member', async () => {
  const { defineStore } = await import('pinia')

  return {
    useMemberStore: defineStore('member', {
      state: () => ({ delete_at: null, pending_deletion: false })
    })
  }
})

vi.mock('@/stores/session', async () => {
  const { defineStore } = await import('pinia')
  const { createEventHook } = await import('@/utils/event-hook')

  return {
    sessionEvents: {
      signedIn: createEventHook(),
      reset: createEventHook(),
      newAccount: createEventHook()
    },
    useSessionStore: defineStore('sessionStore', {
      actions: { logout: (...args) => mockLogout(...args) }
    })
  }
})

vi.mock('gsap', () => {
  const finished = (opts) => {
    opts?.onComplete?.()
    return { then: (cb) => Promise.resolve().then(cb), eventCallback: () => {} }
  }
  return {
    gsap: {
      set: vi.fn(),
      to: vi.fn((_el, opts) => finished(opts)),
      fromTo: vi.fn((_el, _from, opts) => finished(opts)),
      isTweening: vi.fn(() => false),
      globalTimeline: { timeScale: () => 1 }
    }
  }
})

const UiButtonStub = defineComponent({
  name: 'UiButton',
  inheritAttrs: false,
  emits: ['press'],
  setup(_props, { emit, slots }) {
    const attrs = useAttrs()
    return () => h('button', { ...attrs, onClick: () => emit('press') }, slots.default?.())
  }
})

const UiIconStub = defineComponent({
  name: 'UiIcon',
  setup() {
    return () => h('div')
  }
})

const NoticeHost = defineComponent({
  props: { show: { type: Boolean, default: true } },
  setup(props) {
    const notice = useNoticeStore()

    return () =>
      h('div', [
        props.show ? h(PendingDeletionNoticeComponent) : null,
        ...notice.toast_notices.map((item) =>
          h(NoticeToast, { key: item.id, notice: item, onClose: notice.removeNotice })
        ),
        ...notice.panel_notices.map((item) =>
          h(NoticePanel, { key: item.id, notice: item, onClose: notice.removeNotice })
        )
      ])
  }
})

let pending

const t = (key) => config.global.plugins[0].global.t(key)

const options = ({ pending_deletion = false } = {}) => ({
  global: {
    plugins: [
      createTestingPinia({
        createSpy: vi.fn,
        stubActions: false,
        initialState: { member: { pending_deletion, delete_at: null } }
      })
    ],
    stubs: { UiButton: UiButtonStub, UiIcon: UiIconStub, transition: false }
  }
})

function panel() {
  return pending.panel.root
}

function actionButtons() {
  return pending.action_buttons
}

function recoverButton() {
  return actionButtons()[0]
}

function signOutButton() {
  return actionButtons()[1]
}

function toastBodies() {
  return pending.toast_bodies
}

beforeEach(() => {
  mountOverlayLayers()
  mockLogout.mockReset()
  mockQueryCache.invalidateQueries.mockReset().mockResolvedValue(undefined)
  mockQueryCache.remove.mockReset()
  mockRouterPush.mockReset()
  mockRestoreAccount.mockReset().mockResolvedValue(undefined)
})

afterEach(() => {
  pending?.unmount()
  pending = undefined
  removeOverlayLayers()
})

describe('PendingDeletionNotice', () => {
  describe('on mount', () => {
    test('renders exactly one panel with the heading and no close button', async () => {
      pending = PendingDeletionNotice.mount_within(NoticeHost, options())
      await flushPromises()

      expect(pending.panels).toHaveLength(1)
      expect(pending.panel.body.text()).toContain(t('pending-deletion-notice.heading'))
      expect(pending.panel.close.exists()).toBe(false)
    })

    test('renders a recover and a sign-out action with their labels', async () => {
      pending = PendingDeletionNotice.mount_within(NoticeHost, options())
      await flushPromises()

      expect(actionButtons()).toHaveLength(2)
      expect(recoverButton().text()).toBe(t('pending-deletion-notice.recover-button'))
      expect(signOutButton().text()).toBe(t('pending-deletion-notice.sign-out-button'))
    })
  })

  describe('on unmount', () => {
    test('removes the panel it opened', async () => {
      pending = PendingDeletionNotice.mount_within(NoticeHost, options())
      await flushPromises()
      const notice = useNoticeStore()

      await pending.setProps({ show: false })
      await flushPromises()

      expect(notice.removeNotice).toHaveBeenCalledOnce()
      expect(panel().exists()).toBe(false)
      expect(mockLogout).not.toHaveBeenCalled()
    })

    test('does not remove the panel again when it was already dismissed', async () => {
      pending = PendingDeletionNotice.mount_within(NoticeHost, options())
      await flushPromises()
      const notice = useNoticeStore()
      await signOutButton().trigger('click')
      await flushPromises()

      await pending.setProps({ show: false })
      await flushPromises()

      expect(notice.removeNotice).toHaveBeenCalledOnce()
    })
  })

  describe('recover action', () => {
    test('invalidates the query cache and awaits it before navigating to the dashboard', async () => {
      const callOrder = []
      mockQueryCache.invalidateQueries.mockImplementationOnce(async () => {
        callOrder.push('invalidate')
      })
      mockRouterPush.mockImplementationOnce(() => callOrder.push('navigate'))
      pending = PendingDeletionNotice.mount_within(NoticeHost, options())
      await flushPromises()

      await recoverButton().trigger('click')
      await flushPromises()

      expect(mockRestoreAccount).toHaveBeenCalledOnce()
      expect(callOrder).toEqual(['invalidate', 'navigate'])
      expect(mockRouterPush).toHaveBeenCalledWith({ name: 'dashboard' })
    })

    test('invalidates only, never removes cache entries', async () => {
      pending = PendingDeletionNotice.mount_within(NoticeHost, options())
      await flushPromises()

      await recoverButton().trigger('click')
      await flushPromises()

      expect(mockQueryCache.invalidateQueries).toHaveBeenCalledOnce()
      expect(mockQueryCache.remove).not.toHaveBeenCalled()
    })

    test('closes the panel and shows a success toast', async () => {
      pending = PendingDeletionNotice.mount_within(NoticeHost, options())
      await flushPromises()

      await recoverButton().trigger('click')
      await flushPromises()

      expect(panel().exists()).toBe(false)
      expect(toastBodies()).toHaveLength(1)
      expect(toastBodies()[0].text()).toContain(t('toast.success.account-restored'))
    })

    test('does not remove the panel a second time on unmount after recovering', async () => {
      pending = PendingDeletionNotice.mount_within(NoticeHost, options())
      await flushPromises()
      const notice = useNoticeStore()
      await recoverButton().trigger('click')
      await flushPromises()

      await pending.setProps({ show: false })
      await flushPromises()

      expect(notice.removeNotice).toHaveBeenCalledOnce()
    })

    test('does not sign the member out on success', async () => {
      pending = PendingDeletionNotice.mount_within(NoticeHost, options())
      await flushPromises()

      await recoverButton().trigger('click')
      await flushPromises()

      expect(mockLogout).not.toHaveBeenCalled()
    })

    test('shows an error toast and leaves the panel and route alone when restoreAccount rejects', async () => {
      mockRestoreAccount.mockRejectedValueOnce(new Error('grace period expired'))
      pending = PendingDeletionNotice.mount_within(NoticeHost, options())
      await flushPromises()

      await recoverButton().trigger('click')
      await flushPromises()

      expect(toastBodies()).toHaveLength(1)
      expect(toastBodies()[0].text()).toContain(t('toast.error.account-restore-failed'))
      expect(panel().exists()).toBe(true)
      expect(mockQueryCache.invalidateQueries).not.toHaveBeenCalled()
      expect(mockRouterPush).not.toHaveBeenCalled()
    })
  })

  describe('sign-out action', () => {
    test.each([true, false])(
      'logs the member out exactly once and closes the panel when pending_deletion is %s',
      async (pending_deletion) => {
        pending = PendingDeletionNotice.mount_within(NoticeHost, options({ pending_deletion }))
        await flushPromises()

        await signOutButton().trigger('click')
        await flushPromises()

        expect(mockLogout).toHaveBeenCalledOnce()
        expect(panel().exists()).toBe(false)
      }
    )

    test('does not log out again when unmounted after signing out', async () => {
      pending = PendingDeletionNotice.mount_within(NoticeHost, options())
      await flushPromises()
      await signOutButton().trigger('click')
      await flushPromises()

      await pending.setProps({ show: false })
      await flushPromises()

      expect(mockLogout).toHaveBeenCalledOnce()
    })
  })
})

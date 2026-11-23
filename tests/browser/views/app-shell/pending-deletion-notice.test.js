import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { mount, flushPromises, config, DOMWrapper } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import { defineComponent, h, useAttrs } from 'vue'
import PendingDeletionNotice from '@/views/app-shell/pending-deletion-notice.vue'
import NoticePanel from '@/components/ui-kit/notice/panel.vue'
import NoticeToast from '@/components/ui-kit/notice/toast.vue'
import UiButton from '@/components/ui-kit/button/index.vue'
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

vi.mock('gsap', () => ({
  gsap: {
    set: vi.fn(),
    to: vi.fn((_el, opts) => opts?.onComplete?.()),
    isTweening: vi.fn(() => false),
    timeline: () => {
      const state = { onComplete: null }
      const tl = {
        to: () => tl,
        fromTo: () => tl,
        call: (fn) => {
          fn?.()
          return tl
        },
        eventCallback: (_name, cb) => {
          state.onComplete = cb
          return tl
        },
        play: () => {
          state.onComplete?.()
          return tl
        },
        progress: () => tl,
        kill: () => tl
      }
      return tl
    }
  }
}))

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
        props.show ? h(PendingDeletionNotice) : null,
        ...notice.toast_notices.map((item) =>
          h(NoticeToast, { key: item.id, notice: item, onClose: notice.removeNotice })
        ),
        ...notice.panel_notices.map((item) =>
          h(NoticePanel, { key: item.id, notice: item, onClose: notice.removeNotice })
        )
      ])
  }
})

let wrapper

const t = (key) => config.global.plugins[0].global.t(key)

async function mountNotice({ pending_deletion = false } = {}) {
  wrapper = mount(NoticeHost, {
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
  await flushPromises()

  return wrapper
}

function panel() {
  return page().find('[data-testid="ui-kit-notice-panel"]')
}

function page() {
  return new DOMWrapper(document.body)
}

function actionButtons() {
  const actions = document.querySelector('[data-testid="ui-kit-notice-panel__actions"]')

  return wrapper.findAllComponents(UiButton).filter((button) => actions?.contains(button.element))
}

function recoverButton() {
  return actionButtons()[0]
}

function signOutButton() {
  return actionButtons()[1]
}

function toastBodies() {
  return wrapper.findAll('[data-testid="ui-kit-notice-toast__body"]')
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
  wrapper?.unmount()
  wrapper = undefined
  removeOverlayLayers()
})

describe('PendingDeletionNotice', () => {
  describe('on mount', () => {
    test('renders exactly one panel with the heading and no close button', async () => {
      await mountNotice()

      expect(page().findAll('[data-testid="ui-kit-notice-panel"]')).toHaveLength(1)
      expect(page().find('[data-testid="ui-kit-notice-panel__body"]').text()).toContain(
        t('pending-deletion-notice.heading')
      )
      expect(page().find('[data-testid="ui-kit-notice-panel__close"]').exists()).toBe(false)
    })

    test('renders a recover and a sign-out action with their labels', async () => {
      await mountNotice()

      expect(actionButtons()).toHaveLength(2)
      expect(recoverButton().text()).toBe(t('pending-deletion-notice.recover-button'))
      expect(signOutButton().text()).toBe(t('pending-deletion-notice.sign-out-button'))
    })
  })

  describe('on unmount', () => {
    test('removes the panel it opened', async () => {
      await mountNotice()
      const notice = useNoticeStore()

      await wrapper.setProps({ show: false })
      await flushPromises()

      expect(notice.removeNotice).toHaveBeenCalledOnce()
      expect(panel().exists()).toBe(false)
      expect(mockLogout).not.toHaveBeenCalled()
    })

    test('does not remove the panel again when it was already dismissed', async () => {
      await mountNotice()
      const notice = useNoticeStore()
      await signOutButton().trigger('click')
      await flushPromises()

      await wrapper.setProps({ show: false })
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
      await mountNotice()

      await recoverButton().trigger('click')
      await flushPromises()

      expect(mockRestoreAccount).toHaveBeenCalledOnce()
      expect(callOrder).toEqual(['invalidate', 'navigate'])
      expect(mockRouterPush).toHaveBeenCalledWith({ name: 'dashboard' })
    })

    test('invalidates only, never removes cache entries', async () => {
      await mountNotice()

      await recoverButton().trigger('click')
      await flushPromises()

      expect(mockQueryCache.invalidateQueries).toHaveBeenCalledOnce()
      expect(mockQueryCache.remove).not.toHaveBeenCalled()
    })

    test('closes the panel and shows a success toast', async () => {
      await mountNotice()

      await recoverButton().trigger('click')
      await flushPromises()

      expect(panel().exists()).toBe(false)
      expect(toastBodies()).toHaveLength(1)
      expect(toastBodies()[0].text()).toContain(t('toast.success.account-restored'))
    })

    test('does not remove the panel a second time on unmount after recovering', async () => {
      await mountNotice()
      const notice = useNoticeStore()
      await recoverButton().trigger('click')
      await flushPromises()

      await wrapper.setProps({ show: false })
      await flushPromises()

      expect(notice.removeNotice).toHaveBeenCalledOnce()
    })

    test('does not sign the member out on success', async () => {
      await mountNotice()

      await recoverButton().trigger('click')
      await flushPromises()

      expect(mockLogout).not.toHaveBeenCalled()
    })

    test('shows an error toast and leaves the panel and route alone when restoreAccount rejects', async () => {
      mockRestoreAccount.mockRejectedValueOnce(new Error('grace period expired'))
      await mountNotice()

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
        await mountNotice({ pending_deletion })

        await signOutButton().trigger('click')
        await flushPromises()

        expect(mockLogout).toHaveBeenCalledOnce()
        expect(panel().exists()).toBe(false)
      }
    )

    test('does not log out again when unmounted after signing out', async () => {
      await mountNotice()
      await signOutButton().trigger('click')
      await flushPromises()

      await wrapper.setProps({ show: false })
      await flushPromises()

      expect(mockLogout).toHaveBeenCalledOnce()
    })
  })
})

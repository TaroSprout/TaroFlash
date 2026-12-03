import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { DOMWrapper, flushPromises } from '@vue/test-utils'
import { defineComponent, h, computed, ref, nextTick } from 'vue'
import { motionStoreStub } from '@tests/fixtures/motion'

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

// ── Hoisted state ─────────────────────────────────────────────────────────────

const { mockEditor, mockDanger, mockEmitSfx, mockAlertWarn, mockAccountAccessOnChromeBack } =
  vi.hoisted(() => ({
    mockEditor: {
      draft: {
        display_name: 'Chris',
        description: 'hi',
        preferences: { accessibility: { left_hand: false } },
        cover_config: { theme: 'green-500', theme_dark: 'green-800', pattern: 'bank-note' }
      },
      email: { value: 'chris@example.com' },
      created_at: { value: '2026-01-01T00:00:00Z' },
      plan: { value: 'pro' },
      is_dirty: { value: false },
      saving: { value: false },
      saveMember: vi.fn().mockResolvedValue(true)
    },
    mockDanger: {
      onDeleteAccount: vi.fn(),
      deleting_account: { value: false }
    },
    mockEmitSfx: vi.fn(),
    mockAlertWarn: vi.fn(),
    mockAccountAccessOnChromeBack: vi.fn()
  }))

// ── Mocks ─────────────────────────────────────────────────────────────────────

vi.mock('@/composables/member/editor', () => ({
  useMemberEditor: () => mockEditor,
  memberEditorKey: Symbol('memberEditor')
}))

vi.mock('@/composables/member/danger-actions', () => ({
  useMemberDangerActions: vi.fn(() => mockDanger),
  memberDangerActionsKey: Symbol('memberDangerActions')
}))

vi.mock('@/composables/storage/session-ref', async () => {
  const { ref } = await import('vue')
  return { useSessionRef: (_key, initial) => ref(initial) }
})

vi.mock('@/composables/alert', () => ({
  useAlert: () => ({ warn: mockAlertWarn })
}))

vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx, emitHoverSfx: vi.fn() }))

vi.mock('@/views/settings/tab-profile/index.vue', async () => {
  const { defineComponent } = await import('vue')
  const { slotStub } = await import('@tests/helpers/slot-stub')
  return {
    default: defineComponent({
      name: 'TabProfile',
      setup: () => slotStub('tab-profile-stub')
    })
  }
})

vi.mock('@/views/settings/tab-app/index.vue', async () => {
  const { defineComponent } = await import('vue')
  const { slotStub } = await import('@tests/helpers/slot-stub')
  return {
    default: defineComponent({
      name: 'TabApp',
      setup: () => slotStub('tab-app-stub')
    })
  }
})

vi.mock('@/views/settings/tab-danger-zone/index.vue', async () => {
  const { defineComponent } = await import('vue')
  const { slotStub } = await import('@tests/helpers/slot-stub')
  return {
    default: defineComponent({
      name: 'TabDangerZone',
      setup: () => slotStub('tab-danger-zone-stub')
    })
  }
})

vi.mock('@/views/settings/tab-subscription/index.vue', async () => {
  const { defineComponent } = await import('vue')
  const { slotStub } = await import('@tests/helpers/slot-stub')
  return {
    default: defineComponent({
      name: 'TabSubscription',
      setup: () => slotStub('tab-subscription-stub')
    })
  }
})

vi.mock('@/views/settings/tab-account-access/index.vue', async () => {
  const { defineComponent, h } = await import('vue')
  return {
    default: defineComponent({
      name: 'TabAccountAccess',
      setup(_p, { expose }) {
        expose({ onChromeBack: mockAccountAccessOnChromeBack })
        return () => h('div', { 'data-testid': 'tab-account-access-stub' })
      }
    })
  }
})

vi.mock('@/views/settings/settings-aside.vue', async () => {
  const { defineComponent } = await import('vue')
  const { slotStub } = await import('@tests/helpers/slot-stub')
  return {
    default: defineComponent({
      name: 'SettingsAside',
      setup: () => slotStub('settings-aside-stub')
    })
  }
})

vi.mock('@/views/settings/settings-save-button.vue', async () => {
  const { defineComponent } = await import('vue')
  const { slotStub } = await import('@tests/helpers/slot-stub')
  return {
    default: defineComponent({
      name: 'SettingsSaveButton',
      setup: () => slotStub('settings-save-button-stub')
    })
  }
})

// ── PagedWindow stub ──────────────────────────────────────────────────────────
// Settings' own routing/chrome-back wiring is under test; paged-window's own
// pages/directory/back-mode behavior is covered in
// tests/integration/components/layout-kit/paged-window/index.test.js.

// Shared reactive layout mode the stub exposes, so tests can cross breakpoints
// mid-test the same way the deck-settings suite does.
const stub_layout_mode = ref('desktop')

const stub_nodes = { select_account_access: null, back: null, rail: null }

async function press(name) {
  stub_nodes[name].click()
  await nextTick()
}

const PagedWindowStub = defineComponent({
  name: 'PagedWindow',
  props: {
    active: { type: String, default: null },
    pages: { type: Array, default: () => [] },
    groups: { type: Array, default: () => [] }
  },
  emits: ['close', 'back', 'select', 'reselect', 'update:active'],
  setup(props, { slots, emit, expose }) {
    const displayed_page = computed(() => props.active ?? 'directory')
    expose({
      layout_mode: computed(() => stub_layout_mode.value),
      displayed_page,
      has_sidebar: computed(() => stub_layout_mode.value === 'desktop')
    })

    return () =>
      h('div', { 'data-testid': 'paged-window-stub' }, [
        h('div', { 'data-testid': 'pw__header-content' }, slots['header-content']?.()),
        h('button', { 'data-testid': 'pw__close', onClick: () => emit('close') }, 'close'),
        h(
          'button',
          {
            'data-testid': 'pw__back',
            ref: (el) => (stub_nodes.back = el),
            onClick: () => emit('back')
          },
          'back'
        ),
        h(
          'button',
          {
            'data-testid': 'pw__select-account-access',
            ref: (el) => (stub_nodes.select_account_access = el),
            onClick: () => emit('update:active', 'account-access')
          },
          'account-access'
        ),
        h(
          'div',
          { 'data-testid': 'pw__rail', ref: (el) => (stub_nodes.rail = el) },
          slots.rail?.()
        ),
        h('div', { 'data-testid': 'pw__directory-footer' }, slots['directory-footer']?.()),
        h(
          'div',
          { 'data-testid': 'pw__default' },
          slots.default?.({ displayed_page: displayed_page.value })
        )
      ])
  }
})

import { setActivePinia, createPinia } from 'pinia'
import { SettingsView } from '@tests/support/views/settings/settings-view'
import { SettingsRail } from '@tests/support/views/settings/sections/settings-rail/settings-rail'
import { useOverlayStore } from '@/overlay/stack'
import AvatarPickerModal from '@/components/member/avatar-picker-modal.vue'
import { makeOverlayContext, OVERLAY_CONTEXT_KEY } from '@tests/fixtures/overlay'

const MemberCardStub = defineComponent({
  name: 'MemberCard',
  inheritAttrs: false,
  props: { editable: Boolean },
  emits: ['edit-avatar'],
  setup(props, { emit }) {
    return () =>
      h('button', {
        'data-testid': 'member-card-stub',
        'data-editable': String(!!props.editable),
        onClick: () => emit('edit-avatar')
      })
  }
})

// ── Factory ───────────────────────────────────────────────────────────────────

function makeWrapper(overrides = {}, member_card_stub) {
  const close = vi.fn()
  const dismiss = vi.fn()
  let interceptor = null
  const overlay_context = makeOverlayContext({
    close,
    dismiss,
    onCloseRequest: (fn) => {
      interceptor = fn
    },
    ...overrides
  })
  const wrapper = SettingsView.mount({
    global: {
      stubs: {
        PagedWindow: PagedWindowStub,
        ...(member_card_stub ? { MemberCard: member_card_stub } : {})
      },
      provide: { [OVERLAY_CONTEXT_KEY]: overlay_context }
    }
  })
  return Object.assign(wrapper, { close, dismiss, getInterceptor: () => interceptor })
}

// ── Reset ─────────────────────────────────────────────────────────────────────

beforeEach(() => {
  setActivePinia(createPinia())
  stub_layout_mode.value = 'desktop'
  mockEditor.is_dirty.value = false
  mockEditor.saving.value = false
  mockEditor.saveMember.mockReset().mockResolvedValue(true)
  mockEmitSfx.mockReset()
  mockDanger.onDeleteAccount.mockReset()
  mockAlertWarn.mockReset()
  mockAccountAccessOnChromeBack.mockReset()
})

// ── pages composition ───────────────────────────────────────────────────────

describe('settings app — pages composition', () => {
  test('exposes the four sidebar pages in the expected order, excluding account-access', () => {
    const wrapper = makeWrapper()
    const pw = wrapper.paged_window
    const sidebar_values = pw
      .props('pages')
      .filter((p) => p.sidebar !== false)
      .map((p) => p.value)
    expect(sidebar_values).toEqual(['profile', 'app', 'subscription', 'danger-zone'])
  })

  test('account-access is present in the registry but marked sidebar: false', () => {
    const wrapper = makeWrapper()
    const pw = wrapper.paged_window
    const account_access = pw.props('pages').find((p) => p.value === 'account-access')
    expect(account_access).toBeTruthy()
    expect(account_access.sidebar).toBe(false)
  })
})

// ── Header copy ───────────────────────────────────────────────────────────────

describe('settings app — header copy is static across tabs', () => {
  test('renders the static header title with no tab selected', () => {
    const wrapper = makeWrapper()
    expect(wrapper.header.title.text()).toBe('App Settings')
  })

  test('header copy stays the same when the active tab changes', async () => {
    const wrapper = makeWrapper()
    await press('select_account_access')
    expect(wrapper.header.title.text()).toBe('App Settings')
  })
})

// ── active_page defaults ───────────────────────────────────────────────────────

describe('settings app — active_page is a plain, non-persisted ref', () => {
  test('defaults to null on every mount', () => {
    const wrapper = makeWrapper()
    expect(wrapper.wrapper.vm.active_page).toBe(null)
  })

  test('a second mount starts fresh, with no cross-mount state leak', () => {
    const w1 = makeWrapper()
    w1.wrapper.vm.active_page = 'app'
    w1.unmount()

    const w2 = makeWrapper()
    expect(w2.wrapper.vm.active_page).toBe(null)
  })
})

// ── Back navigation ───────────────────────────────────────────────────────────

describe('settings app — back navigation', () => {
  test('onBack clears the active tab and plays the ui.press sfx', async () => {
    const wrapper = makeWrapper()
    await flushPromises()
    await press('select_account_access')
    expect(wrapper.wrapper.vm.active_page).toBe('account-access')

    await wrapper.wrapper.vm.onBack()

    expect(wrapper.wrapper.vm.active_page).toBe(null)
    expect(mockEmitSfx).toHaveBeenCalledWith('ui.press')
  })

  test('the paged-window back emit routes to onChromeBack, clearing the active tab', async () => {
    const wrapper = makeWrapper()
    await flushPromises()
    await press('select_account_access')

    await press('back')
    await flushPromises()

    expect(wrapper.wrapper.vm.active_page).toBe(null)
  })
})

// ── onChromeBack delegation ──────────────────────────────────────

describe('settings app — onChromeBack delegates to the active tab first', () => {
  test('falls through to the default exit when the active tab has no onChromeBack', async () => {
    const wrapper = makeWrapper()
    await flushPromises()
    await press('select_account_access')

    // account-access's onChromeBack defaults to returning false in this suite
    // until a test overrides it — falling through clears active_page.
    mockAccountAccessOnChromeBack.mockReturnValue(false)
    await wrapper.wrapper.vm.onChromeBack()

    expect(wrapper.wrapper.vm.active_page).toBe(null)
    expect(mockEmitSfx).toHaveBeenCalledWith('ui.press')
  })

  test('stays on the tab when the active tab onChromeBack returns true (handled locally)', async () => {
    mockAccountAccessOnChromeBack.mockReturnValue(true)
    const wrapper = makeWrapper()
    await flushPromises()
    await press('select_account_access')

    mockEmitSfx.mockClear()
    await wrapper.wrapper.vm.onChromeBack()

    expect(mockAccountAccessOnChromeBack).toHaveBeenCalledOnce()
    expect(wrapper.wrapper.vm.active_page).toBe('account-access')
    // Sound still plays even when a nested tab handles its own back-navigation.
    expect(mockEmitSfx).toHaveBeenCalledWith('ui.press')
  })
})

// ── onClose — unsaved-changes guard ──────────────────────────────────────────

describe('settings app — close-interceptor unsaved-changes guard', () => {
  test('the close interceptor resolves true immediately when editor is not dirty', async () => {
    mockEditor.is_dirty.value = false
    const wrapper = makeWrapper()

    const allowed = await wrapper.getInterceptor()()

    expect(mockAlertWarn).not.toHaveBeenCalled()
    expect(allowed).toBe(true)
  })

  test('shows the alert when editor is dirty, and resolves true only on confirm', async () => {
    mockEditor.is_dirty.value = true
    mockAlertWarn.mockReturnValue({ response: Promise.resolve(true) })
    const wrapper = makeWrapper()

    const allowed = await wrapper.getInterceptor()()

    expect(mockAlertWarn).toHaveBeenCalledOnce()
    expect(allowed).toBe(true)
  })

  test('resolves false (blocks the close) when the user cancels the alert', async () => {
    mockEditor.is_dirty.value = true
    mockAlertWarn.mockReturnValue({ response: Promise.resolve(false) })
    const wrapper = makeWrapper()

    const allowed = await wrapper.getInterceptor()()

    expect(allowed).toBe(false)
  })
})

// ── member-card avatar edit wiring ────────────────────────────────────────────

describe('settings app — member-card avatar edit wiring', () => {
  test('passes editable to member-card', async () => {
    const wrapper = makeWrapper({}, MemberCardStub)
    await flushPromises()
    expect(wrapper.member_card.attributes('data-editable')).toBe('true')
  })

  test('emitting edit-avatar on member-card opens the avatar picker overlay', async () => {
    const wrapper = makeWrapper({}, MemberCardStub)
    await flushPromises()

    await wrapper.member_card.trigger('click')

    const store = useOverlayStore()
    expect(store.layers).toHaveLength(1)
    expect(store.layers[0].mount.component).toBe(AvatarPickerModal)
  })
})

// ── Layout poses across breakpoints ───────────────────────────────────────────

describe('settings app — layout poses across breakpoints', () => {
  test('tablet keeps the aside, drops the desktop width', async () => {
    const wrapper = makeWrapper()
    stub_layout_mode.value = 'tablet'
    await nextTick()
    await nextTick()

    expect(wrapper.root.attributes('data-layout')).toBe('tablet')
    expect(wrapper.rail.aside.exists()).toBe(true)
    expect(wrapper.rail.pinned_preview.exists()).toBe(true)
  })

  test('the pinned preview and aside live together in the rail slot, not an overlay', async () => {
    makeWrapper()
    await nextTick()
    await nextTick()

    const rail = new SettingsRail(new DOMWrapper(stub_nodes.rail))
    expect(rail.rail.exists()).toBe(true)
    expect(rail.pinned_preview.exists()).toBe(true)
    expect(rail.aside.exists()).toBe(true)
  })

  test('the aside has no inline measurement and sits after the preview in the rail', async () => {
    const wrapper = makeWrapper()
    await nextTick()
    await nextTick()

    const aside = wrapper.rail.aside
    const preview = wrapper.rail.pinned_preview
    expect(aside.attributes('style')).toBeUndefined()
    expect(
      preview.element.compareDocumentPosition(aside.element) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })

  test('tablet keeps the preview and aside in the rail too', async () => {
    makeWrapper()
    stub_layout_mode.value = 'tablet'
    await nextTick()
    await nextTick()

    const rail = new SettingsRail(new DOMWrapper(stub_nodes.rail))
    expect(rail.pinned_preview.exists()).toBe(true)
    expect(rail.aside.exists()).toBe(true)
  })

  test('phone drops the aside and preview, and shows the directory save button', async () => {
    const wrapper = makeWrapper()
    stub_layout_mode.value = 'phone'
    await nextTick()
    await nextTick()

    expect(wrapper.rail.aside.exists()).toBe(false)
    expect(wrapper.rail.pinned_preview.exists()).toBe(false)
    expect(wrapper.save_button.exists()).toBe(true)
  })
})

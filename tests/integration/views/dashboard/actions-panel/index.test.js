import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import { defineComponent, h, useAttrs } from 'vue'
import { createI18n } from 'vue-i18n'
import messages from '@intlify/unplugin-vue-i18n/messages'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const { mockOpenModal, mockEmitSfx } = vi.hoisted(() => ({
  mockOpenModal: vi.fn(),
  mockEmitSfx: vi.fn()
}))

vi.mock('@/overlay/modals', async (importOriginal) => ({
  ...(await importOriginal()),
  openModal: mockOpenModal
}))

vi.mock('@/stores/member', () => ({
  useMemberStore: () => ({ display_name: 'Ada', cover: { avatar: 'panda' } })
}))

vi.mock('@/sfx/bus', () => ({
  emitSfx: mockEmitSfx,
  emitHoverSfx: vi.fn()
}))

// ── Stubs ─────────────────────────────────────────────────────────────────────

const PolaroidStub = defineComponent({
  name: 'MemberPolaroid',
  props: {
    avatar: { type: String, default: undefined },
    size: { type: String, default: undefined },
    interactive: { type: Boolean, default: false }
  },
  setup(props) {
    return () =>
      h('div', {
        'data-testid': 'member-polaroid-stub',
        'data-avatar': props.avatar,
        'data-size': props.size,
        'data-interactive': String(props.interactive)
      })
  }
})

const FieldRowStub = defineComponent({
  name: 'FieldRow',
  inheritAttrs: false,
  props: {
    label: { type: String, default: undefined },
    icon: { type: String, default: undefined }
  },
  setup(props, { slots }) {
    const attrs = useAttrs()
    return () =>
      h('div', { ...attrs, 'data-label': props.label, 'data-icon': props.icon }, slots.default?.())
  }
})

const DashboardActionsPanelShellStub = defineComponent({
  name: 'DashboardActionsPanelShell',
  inheritAttrs: false,
  setup(_props, { slots }) {
    const attrs = useAttrs()
    return () => h('div', { ...attrs }, [slots.polaroid?.(), slots.header?.(), slots.body?.()])
  }
})

// ── Component import (after mocks) ────────────────────────────────────────────

import DashboardActionsPanel from '@/views/dashboard/actions-panel/index.vue'

const { t } = createI18n({ locale: 'en-us', legacy: false, messages }).global

// ── Helpers ───────────────────────────────────────────────────────────────────

function mount(due_decks = [], deck_count = 0, global_overrides = {}) {
  return shallowMount(DashboardActionsPanel, {
    props: { due_decks, deck_count },
    global: {
      stubs: {
        DashboardActionsPanelShell: DashboardActionsPanelShellStub,
        MemberPolaroid: PolaroidStub,
        FieldRow: FieldRowStub
      },
      directives: { sfx: {} },
      ...global_overrides
    }
  })
}

// ── Tests ─────────────────────────────────────────────────────────────────────

beforeEach(() => {
  mockOpenModal.mockClear()
  mockEmitSfx.mockClear()
})

describe('DashboardActionsPanel — header', () => {
  test('renders the member display name', () => {
    const wrapper = mount()
    expect(wrapper.find('[data-testid="dashboard-actions-panel__header"]').text()).toBe('Ada')
  })

  test('exposes the full display name via the title attribute', () => {
    const wrapper = mount()
    expect(
      wrapper.find('[data-testid="dashboard-actions-panel__header"]').attributes('title')
    ).toBe('Ada')
  })

  test('passes the member store avatar into the interactive polaroid', () => {
    const wrapper = mount()
    const polaroid = wrapper.find('[data-testid="member-polaroid-stub"]')
    expect(polaroid.attributes('data-avatar')).toBe('panda')
    expect(polaroid.attributes('data-interactive')).toBe('true')
  })

  test('renders the polaroid at the small size', () => {
    const wrapper = mount()
    expect(wrapper.find('[data-testid="member-polaroid-stub"]').attributes('data-size')).toBe('sm')
  })

  test('the wrapper div carries the positioning classes moved off the polaroid', () => {
    const wrapper = mount()
    const polaroid_wrapper = wrapper.find('[data-testid="dashboard-actions-panel__polaroid"]')
    expect(polaroid_wrapper.classes()).toContain('absolute')
    expect(polaroid_wrapper.classes()).toContain('top-1')
    expect(polaroid_wrapper.classes()).toContain('-left-1')
    expect(polaroid_wrapper.classes()).toContain('z-10')
  })

  // `group` is load-bearing: the polaroid's swing is a `group-hover:` class, so
  // it only ever fires if the wrapper opens the group. `cursor-pointer` is the
  // affordance that says the polaroid is clickable at all.
  test('the wrapper div opens the hover group and shows the click affordance', () => {
    const wrapper = mount()
    const polaroid_wrapper = wrapper.find('[data-testid="dashboard-actions-panel__polaroid"]')
    expect(polaroid_wrapper.classes()).toContain('group')
    expect(polaroid_wrapper.classes()).toContain('cursor-pointer')
  })

  test('clicking the polaroid wrapper opens the settings modal on its default tab', async () => {
    const wrapper = mount()
    await wrapper.find('[data-testid="dashboard-actions-panel__polaroid"]').trigger('click')
    expect(mockOpenModal).toHaveBeenCalledWith('settings')
  })

  test('clicking the polaroid wrapper plays no sound', async () => {
    const wrapper = mount()
    await wrapper.find('[data-testid="dashboard-actions-panel__polaroid"]').trigger('click')
    expect(mockEmitSfx).not.toHaveBeenCalled()
  })

  test('the polaroid wrapper wires v-sfx hover to ui.hover, with no click channel', () => {
    let captured
    const captureDirective = {
      mounted: (_el, binding) => (captured = binding.value),
      updated: (_el, binding) => (captured = binding.value)
    }
    mount([], 0, { directives: { sfx: captureDirective } })

    expect(captured.hover).toBe('ui.hover')
    expect(captured.click).toBeUndefined()
  })
})

describe('DashboardActionsPanel — stats', () => {
  const deck_count = '[data-testid="dashboard-actions-panel__deck-count"]'
  const due_count = '[data-testid="dashboard-actions-panel__due-count"]'

  test('shows the deck count from the prop', () => {
    const wrapper = mount([], 7)

    expect(wrapper.find(deck_count).text()).toBe('7')
  })

  test('shows a deck count of zero', () => {
    const wrapper = mount([], 0)

    expect(wrapper.find(deck_count).text()).toBe('0')
  })

  test('shows the due card count summed across the due decks', () => {
    const wrapper = mount(
      [
        { id: 1, due_count: 3 },
        { id: 2, due_count: 2 }
      ],
      2
    )

    expect(wrapper.find(due_count).text()).toBe('5')
  })

  test('shows a due card count of zero with no due decks', () => {
    const wrapper = mount([], 3)

    expect(wrapper.find(due_count).text()).toBe('0')
  })

  test('labels each stat row with its own locale key', () => {
    const wrapper = mount([], 1)

    expect(wrapper.find(deck_count).attributes('data-label')).toBe(
      t('dashboard.actions-panel.deck-count-label')
    )
    expect(wrapper.find(due_count).attributes('data-label')).toBe(
      t('dashboard.actions-panel.due-count-label')
    )
  })

  test('leads each stat row with its own icon', () => {
    const wrapper = mount([], 1)

    expect(wrapper.find(deck_count).attributes('data-icon')).toBe('card-deck')
    expect(wrapper.find(due_count).attributes('data-icon')).toBe('book-flip-page')
  })
})

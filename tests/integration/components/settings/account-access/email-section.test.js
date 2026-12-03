import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { defineComponent, h, nextTick, ref } from 'vue'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))
vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx, emitHoverSfx: vi.fn(), emitStudySfx: vi.fn() }))

const mockEmailActions = {
  current_email: ref('current@example.com'),
  email: ref(''),
  loading: ref(false),
  error: ref(''),
  pending: ref(false),
  submit: vi.fn()
}
vi.mock('@/views/settings/account-access/use-email-actions', () => ({
  useEmailActions: () => mockEmailActions
}))

import { EmailSection } from '@tests/support/views/settings/sections/account-access/email-section/email-section'

// ── Stubs ─────────────────────────────────────────────────────────────────────

const UiTooltipStub = defineComponent({
  name: 'UiTooltip',
  inheritAttrs: false,
  props: ['element', 'gap', 'suppress', 'text', 'theme', 'theme_dark', 'position', 'visible'],
  setup(_props, { slots, attrs }) {
    return () => h('label', { ...attrs }, slots.default?.())
  }
})

function makeWrapper() {
  return EmailSection.mount({
    global: {
      stubs: { UiTooltip: UiTooltipStub }
    }
  })
}

beforeEach(() => {
  mockEmailActions.current_email.value = 'current@example.com'
  mockEmailActions.email.value = ''
  mockEmailActions.loading.value = false
  mockEmailActions.error.value = ''
  mockEmailActions.pending.value = false
  mockEmailActions.submit.mockReset()
})

describe('EmailSection', () => {
  // ── Structure ─────────────────────────────────────────────────────────────

  test('renders the email section container — a pure form, always', () => {
    const wrapper = makeWrapper()
    expect(wrapper.section.exists()).toBe(true)
  })

  test('renders unchanged when pending flips true — no internal pending panel', async () => {
    const wrapper = makeWrapper()
    mockEmailActions.pending.value = true
    await nextTick()

    expect(wrapper.section.exists()).toBe(true)
    expect(wrapper.pending_panel.exists()).toBe(false)
  })

  // ── field wiring ──────────────────────────────────────────────────────────

  test('typing into the new-email input advances the composable email ref (not just the DOM value)', async () => {
    const wrapper = makeWrapper()
    const input = wrapper.email_field

    await input.setValue('new@example.com')

    expect(mockEmailActions.email.value).toBe('new@example.com')
  })

  // ── submit wiring ─────────────────────────────────────────────────────────

  test('calls submit exactly once when the submit button is pressed', async () => {
    const wrapper = makeWrapper()
    await wrapper.submit.trigger('click')
    expect(mockEmailActions.submit).toHaveBeenCalledOnce()
  })

  test('calls submit exactly once when the form is submitted (Enter key)', async () => {
    const wrapper = makeWrapper()
    await wrapper.form.trigger('submit')
    expect(mockEmailActions.submit).toHaveBeenCalledOnce()
  })

  // ── errors ────────────────────────────────────────────────────────────────

  test('passes the composable error to the email input as tooltip text', () => {
    mockEmailActions.error.value = 'Taken'
    const wrapper = makeWrapper()
    expect(wrapper.email_tooltip.props('text')).toBe('Taken')
  })

  // ── emits 'pending' exactly once when pending flips true ──────

  describe('emits "pending" exactly once when pending flips true', () => {
    test('does not emit "pending" while pending is false', () => {
      const wrapper = makeWrapper()
      expect(wrapper.emitted('pending')).toBeUndefined()
    })

    test('emits "pending" when pending flips to true', async () => {
      const wrapper = makeWrapper()
      mockEmailActions.pending.value = true
      await nextTick()

      expect(wrapper.emitted('pending')).toHaveLength(1)
    })

    test('does not re-emit when pending stays true across another update', async () => {
      const wrapper = makeWrapper()
      mockEmailActions.pending.value = true
      await nextTick()
      mockEmailActions.email.value = 'x@example.com'
      await nextTick()

      expect(wrapper.emitted('pending')).toHaveLength(1)
    })
  })
})

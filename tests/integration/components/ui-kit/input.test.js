import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { defineComponent, h, useAttrs } from 'vue'

// ── Hoisted mocks ──────────────────────────────────────────────────────────────

const { mockEmitSfx } = vi.hoisted(() => ({
  mockEmitSfx: vi.fn()
}))

vi.mock('@/sfx/bus', () => ({
  emitSfx: mockEmitSfx,
  emitHoverSfx: vi.fn()
}))

// UiTooltip wraps with @floating-ui and Teleport; stub so slot content renders.
const TooltipStub = defineComponent({
  name: 'UiTooltip',
  inheritAttrs: false,
  setup(_p, { slots }) {
    const attrs = useAttrs()
    return () => h('label', { ...attrs }, slots.default?.())
  }
})

import { Input } from '@tests/support/components/ui-kit/input/input'
import { vSfx } from '@/sfx/directive'

function mountInput(props = {}) {
  return Input.mount({
    props,
    global: {
      stubs: { UiTooltip: TooltipStub },
      directives: { sfx: vSfx }
    }
  })
}

describe('UiInput', () => {
  beforeEach(() => {
    mockEmitSfx.mockReset()
  })

  // ── Structure ──────────────────────────────────────────────────────────────

  test('renders the input wrapper element', () => {
    const wrapper = mountInput()
    expect(wrapper.box.exists).toBe(true)
  })

  test('renders an <input> element inside the wrapper', () => {
    const wrapper = mountInput()
    expect(wrapper.field.exists()).toBe(true)
  })

  // ── placeholder ────────────────────────────────────────────────────────────

  test('sets placeholder attribute on the <input>', () => {
    const wrapper = mountInput({ placeholder: 'Enter email…' })
    expect(wrapper.field.attributes('placeholder')).toBe('Enter email…')
  })

  // ── label ──────────────────────────────────────────────────────────────────

  test('renders a label span when label prop is provided', () => {
    const wrapper = mountInput({ label: 'Email address' })
    expect(wrapper.label.text()).toBe('Email address')
  })

  test('does not render a label span when label prop is omitted', () => {
    const wrapper = mountInput()
    expect(wrapper.label.exists()).toBe(false)
  })

  // ── model binding ──────────────────────────────────────────────────────────

  test('emits update:value when user types into the input', async () => {
    const wrapper = mountInput()
    await wrapper.field.setValue('hello')
    expect(wrapper.emitted('update:value')).toBeTruthy()
  })

  // ── attrs passthrough ──────────────────────────────────────────────────────

  test('forwards type attribute to the <input>', () => {
    const wrapper = mountInput({ type: 'email' })
    expect(wrapper.field.attributes('type')).toBe('email')
  })

  // ── maxLength ──────────────────────────────────────────────────────────────

  test('sets maxlength attribute on the <input> when maxLength prop is provided', () => {
    const wrapper = mountInput({ maxLength: 12 })
    expect(wrapper.field.attributes('maxlength')).toBe('12')
  })

  test('does not set maxlength attribute when maxLength prop is omitted', () => {
    const wrapper = mountInput()
    expect(wrapper.field.attributes('maxlength')).toBeUndefined()
  })

  // ── sfx on focus ──────────────────────────────────────────────────────────

  test('plays ui.focus sfx when the <input> receives focus', async () => {
    const wrapper = mountInput()
    await wrapper.field.trigger('focus')
    expect(mockEmitSfx).toHaveBeenCalledWith('ui.focus')
  })
})

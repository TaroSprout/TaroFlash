import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { shallowMount, mount } from '@vue/test-utils'

// ── Hoisted mocks (sfx — break the sfx/config ↔ sfx/player circular init) ────

const { coarseRef, fineRef, mockEmitSfx } = vi.hoisted(() => ({
  coarseRef: { value: false },
  fineRef: { value: true },
  mockEmitSfx: vi.fn()
}))

vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx, emitHoverSfx: vi.fn() }))
vi.mock('@/sfx/config', () => ({
  SOUNDS: {},
  BUS_DEFAULTS: { interface: 5, hover: 5 }
}))
vi.mock('@/platform/media-query', () => ({
  useMatchMedia: (query) => (query === 'fine' ? fineRef : coarseRef)
}))

vi.mock('gsap', () => {
  const m = createGsapTimelineMock()
  return {
    gsap: {
      timeline: m.timeline,
      to: m.to,
      isTweening: m.isTweening,
      set: m.set,
      context: m.context,
      globalTimeline: m.globalTimeline
    }
  }
})

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

// ── Component imports (after mocks) ───────────────────────────────────────────

import { createGsapTimelineMock, motionStoreStub } from '@tests/fixtures/motion'

import UiSpinbox from '@/components/ui-kit/spinbox/index.vue'
import SpinboxButton from '@/components/ui-kit/spinbox/button.vue'

function mountSpinbox(props = {}) {
  return shallowMount(UiSpinbox, { props: { value: 0, ...props } })
}

function findInput(wrapper) {
  return wrapper.find('[data-testid="ui-kit-spinbox__input"]')
}

function findDecrement(wrapper) {
  return wrapper.find('[data-testid="ui-kit-spinbox__decrement"]')
}

function findIncrement(wrapper) {
  return wrapper.find('[data-testid="ui-kit-spinbox__increment"]')
}

describe('UiSpinbox', () => {
  // ── Structure ──────────────────────────────────────────────────────────────

  test('renders the spinbox container', () => {
    const wrapper = mountSpinbox()
    expect(wrapper.find('[data-testid="ui-kit-spinbox"]').exists()).toBe(true)
  })

  test('renders increment and decrement buttons', () => {
    const wrapper = mountSpinbox()
    expect(findIncrement(wrapper).exists()).toBe(true)
    expect(findDecrement(wrapper).exists()).toBe(true)
  })

  test('does not render label span when label prop is omitted', () => {
    const wrapper = mountSpinbox()
    expect(wrapper.find('[data-testid="ui-kit-spinbox__label"]').exists()).toBe(false)
  })

  test('renders the label span when label prop is provided', () => {
    const wrapper = mountSpinbox({ label: 'Font size' })
    const label = wrapper.find('[data-testid="ui-kit-spinbox__label"]')
    expect(label.exists()).toBe(true)
    expect(label.text()).toBe('Font size')
  })

  // ── Value display ──────────────────────────────────────────────────────────

  test('shows the current value in the input', () => {
    const wrapper = mountSpinbox({ value: 7 })
    expect(findInput(wrapper).element.value).toBe('7')
  })

  test('renders value+suffix as one string in the input while blurred', () => {
    const wrapper = mountSpinbox({ value: 30, suffix: 'd' })
    expect(findInput(wrapper).element.value).toBe('30d')
  })

  test('renders the bare number, no suffix, once the input is focused', async () => {
    const wrapper = mountSpinbox({ value: 30, suffix: 'd' })
    const input = findInput(wrapper)
    input.element.focus()
    await input.trigger('focus')
    expect(input.element.value).toBe('30')
  })

  test('re-appends the suffix on blur', async () => {
    const wrapper = mountSpinbox({ value: 30, suffix: 'd' })
    const input = findInput(wrapper)
    input.element.focus()
    await input.trigger('focus')
    await input.trigger('blur')
    expect(input.element.value).toBe('30d')
  })

  test('shows the bare number with no suffix prop', () => {
    const wrapper = mountSpinbox({ value: 30 })
    expect(findInput(wrapper).element.value).toBe('30')
  })

  // ── Increment / decrement (v-model) ────────────────────────────────────────

  test('clicking increment emits update:value with value + step', async () => {
    const wrapper = mountSpinbox({ value: 5, step: 1 })
    await findIncrement(wrapper).trigger('click')
    expect(wrapper.emitted('update:value')).toEqual([[6]])
  })

  test('clicking decrement emits update:value with value - step', async () => {
    const wrapper = mountSpinbox({ value: 5, step: 1 })
    await findDecrement(wrapper).trigger('click')
    expect(wrapper.emitted('update:value')).toEqual([[4]])
  })

  test('honors a custom step value', async () => {
    const wrapper = mountSpinbox({ value: 30, step: 10 })
    await findIncrement(wrapper).trigger('click')
    expect(wrapper.emitted('update:value')).toEqual([[40]])
  })

  // ── Bounds ─────────────────────────────────────────────────────────────────

  test('decrement button is disabled at min', () => {
    const wrapper = mountSpinbox({ value: 1, min: 1 })
    expect(findDecrement(wrapper).attributes('disabled')).toBe('true')
  })

  test('increment button is disabled at max', () => {
    const wrapper = mountSpinbox({ value: 10, max: 10 })
    expect(findIncrement(wrapper).attributes('disabled')).toBe('true')
  })

  test('decrement at min does not emit update:value', async () => {
    const wrapper = mountSpinbox({ value: 1, min: 1 })
    await findDecrement(wrapper).trigger('click')
    expect(wrapper.emitted('update:value')).toBeUndefined()
  })

  test('increment at max does not emit update:value', async () => {
    const wrapper = mountSpinbox({ value: 10, max: 10 })
    await findIncrement(wrapper).trigger('click')
    expect(wrapper.emitted('update:value')).toBeUndefined()
  })

  test('decrement clamps to min when step would overshoot', async () => {
    const wrapper = mountSpinbox({ value: 3, min: 1, step: 10 })
    await findDecrement(wrapper).trigger('click')
    expect(wrapper.emitted('update:value')).toEqual([[1]])
  })

  test('increment clamps to max when step would overshoot', async () => {
    const wrapper = mountSpinbox({ value: 8, max: 10, step: 10 })
    await findIncrement(wrapper).trigger('click')
    expect(wrapper.emitted('update:value')).toEqual([[10]])
  })

  // ── Out-of-range recovery ──────────────────────────────────────
  // A stored value outside [min, max] (e.g. a tightened bound after the value
  // was saved) must settle into range on the very first press of the button
  // that moves toward the violated bound — not treat the far edge as already
  // reached and wrap past it.

  test('a value above max settles to max on decrement, not past it to min', async () => {
    const wrapper = mountSpinbox({ value: 45, min: 0, max: 1, step: 1 })
    await findDecrement(wrapper).trigger('click')
    expect(wrapper.emitted('update:value')).toEqual([[1]])
  })

  test('a value above max settles to max on decrement even with a step that would overshoot', async () => {
    const wrapper = mountSpinbox({ value: 45, min: 0, max: 1, step: 10, wrap: true })
    await findDecrement(wrapper).trigger('click')
    expect(wrapper.emitted('update:value')).toEqual([[1]])
  })

  test('a value below min settles to min on increment, not past it to max', async () => {
    const wrapper = mountSpinbox({ value: -10, min: 0, max: 100, step: 1 })
    await findIncrement(wrapper).trigger('click')
    expect(wrapper.emitted('update:value')).toEqual([[0]])
  })

  test('a value below min settles to min on increment even with a step that would overshoot', async () => {
    const wrapper = mountSpinbox({ value: -10, min: 0, max: 1, step: 10, wrap: true })
    await findIncrement(wrapper).trigger('click')
    expect(wrapper.emitted('update:value')).toEqual([[0]])
  })

  // ── Snap to nearest multiple of step ───────────────────────────
  // TARO-141: the steppers snap to the nearest multiple of `step` in the
  // pressed direction rather than offsetting from an off-grid value.

  test('decrement snaps an off-grid value down to the nearest lower multiple of step', async () => {
    const wrapper = mountSpinbox({ value: 42, step: 5, min: 0, max: 100 })
    await findDecrement(wrapper).trigger('click')
    expect(wrapper.emitted('update:value')).toEqual([[40]])
  })

  test('increment snaps an off-grid value up to the nearest higher multiple of step', async () => {
    const wrapper = mountSpinbox({ value: 42, step: 5, min: 0, max: 100 })
    await findIncrement(wrapper).trigger('click')
    expect(wrapper.emitted('update:value')).toEqual([[45]])
  })

  test('decrement on an on-grid value moves by exactly one step', async () => {
    const wrapper = mountSpinbox({ value: 40, step: 5, min: 0, max: 100 })
    await findDecrement(wrapper).trigger('click')
    expect(wrapper.emitted('update:value')).toEqual([[35]])
  })

  test('increment on an on-grid value moves by exactly one step', async () => {
    const wrapper = mountSpinbox({ value: 40, step: 5, min: 0, max: 100 })
    await findIncrement(wrapper).trigger('click')
    expect(wrapper.emitted('update:value')).toEqual([[45]])
  })

  test('a value typed into the field stays off-grid until a stepper is pressed', async () => {
    const wrapper = mountSpinbox({ value: 5, step: 5, min: 0, max: 100 })
    const input = findInput(wrapper)
    input.element.value = '42'
    await input.trigger('input')
    expect(wrapper.emitted('update:value')).toEqual([[42]])
  })

  test('increment snaps an off-grid value up then clamps to max when the snapped multiple overshoots', async () => {
    const wrapper = mountSpinbox({ value: 41, step: 10, min: 0, max: 44 })
    await findIncrement(wrapper).trigger('click')
    expect(wrapper.emitted('update:value')).toEqual([[44]])
  })

  test('decrement snaps an off-grid value down then clamps to min when the snapped multiple undershoots', async () => {
    const wrapper = mountSpinbox({ value: 5, step: 10, min: 3, max: 100 })
    await findDecrement(wrapper).trigger('click')
    expect(wrapper.emitted('update:value')).toEqual([[3]])
  })

  // ── Wrap ───────────────────────────────────────────────────────────────────

  test('decrement at min wraps to max when wrap is enabled', async () => {
    const wrapper = mountSpinbox({ value: 1, min: 1, max: 10, wrap: true })
    await findDecrement(wrapper).trigger('click')
    expect(wrapper.emitted('update:value')).toEqual([[10]])
  })

  test('increment at max wraps to min when wrap is enabled', async () => {
    const wrapper = mountSpinbox({ value: 10, min: 1, max: 10, wrap: true })
    await findIncrement(wrapper).trigger('click')
    expect(wrapper.emitted('update:value')).toEqual([[1]])
  })

  test('wrap keeps both buttons enabled at the bounds', () => {
    const wrapper = mountSpinbox({ value: 1, min: 1, max: 10, wrap: true })
    expect(findDecrement(wrapper).attributes('disabled')).toBe('false')
    expect(findIncrement(wrapper).attributes('disabled')).toBe('false')
  })

  // ── Typing ─────────────────────────────────────────────────────────────────

  test('typing a number updates value via input event', async () => {
    const wrapper = mountSpinbox({ value: 5, min: 1, max: 100 })
    const input = findInput(wrapper)
    input.element.value = '42'
    await input.trigger('input')
    expect(wrapper.emitted('update:value')).toEqual([[42]])
  })

  test('typing digits still parses correctly with a suffix set (suffix never leaks into the numeric model)', async () => {
    const wrapper = mountSpinbox({ value: 5, min: 1, max: 365, suffix: 'd' })
    const input = findInput(wrapper)
    input.element.focus()
    await input.trigger('focus')
    input.element.value = '90'
    await input.trigger('input')
    expect(wrapper.emitted('update:value')).toEqual([[90]])
  })

  test('typing a value above max clamps via input event', async () => {
    const wrapper = mountSpinbox({ value: 5, min: 1, max: 100 })
    const input = findInput(wrapper)
    input.element.value = '999'
    await input.trigger('input')
    expect(wrapper.emitted('update:value')).toEqual([[100]])
  })

  test('clearing the input does not emit update:value', async () => {
    const wrapper = mountSpinbox({ value: 5, min: 1, max: 100 })
    const input = findInput(wrapper)
    input.element.value = ''
    await input.trigger('input')
    expect(wrapper.emitted('update:value')).toBeUndefined()
  })

  test('blur on empty input restores the current value', async () => {
    const wrapper = mountSpinbox({ value: 7, min: 1, max: 100 })
    const input = findInput(wrapper)
    input.element.value = ''
    await input.trigger('blur')
    expect(input.element.value).toBe('7')
    expect(wrapper.emitted('update:value')).toBeUndefined()
  })

  test('blur clamps a typed below-min value to min', async () => {
    const wrapper = mountSpinbox({ value: 50, min: 5, max: 100 })
    const input = findInput(wrapper)
    input.element.value = '1'
    await input.trigger('input')
    await input.trigger('blur')
    const emitted = wrapper.emitted('update:value')
    expect(emitted[emitted.length - 1]).toEqual([5])
    expect(input.element.value).toBe('5')
  })

  test('focus selects all text in the input', async () => {
    const wrapper = mountSpinbox({ value: 42 })
    const input = findInput(wrapper)
    input.element.focus()
    await input.trigger('focus')
    expect(input.element.selectionStart).toBe(0)
    expect(input.element.selectionEnd).toBe(String(input.element.value).length)
  })

  // ── Input mask (beforeinput) ───────────────────────────────────────────────

  test('blocks "." via beforeinput', async () => {
    const wrapper = mountSpinbox({ value: 5, min: 1, max: 100 })
    const input = findInput(wrapper)
    const event = new InputEvent('beforeinput', { data: '.', cancelable: true })
    input.element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
  })

  test('blocks "e" via beforeinput', async () => {
    const wrapper = mountSpinbox({ value: 5, min: 1, max: 100 })
    const input = findInput(wrapper)
    const event = new InputEvent('beforeinput', { data: 'e', cancelable: true })
    input.element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
  })

  test('blocks "+" via beforeinput', async () => {
    const wrapper = mountSpinbox({ value: 5, min: 1, max: 100 })
    const input = findInput(wrapper)
    const event = new InputEvent('beforeinput', { data: '+', cancelable: true })
    input.element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
  })

  test('blocks "-" when min is non-negative', async () => {
    const wrapper = mountSpinbox({ value: 5, min: 0, max: 100 })
    const input = findInput(wrapper)
    const event = new InputEvent('beforeinput', { data: '-', cancelable: true })
    input.element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
  })

  test('allows "-" when min is negative', async () => {
    const wrapper = mountSpinbox({ value: 0, min: -10, max: 10 })
    const input = findInput(wrapper)
    const event = new InputEvent('beforeinput', { data: '-', cancelable: true })
    input.element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(false)
  })

  test('allows digits via beforeinput', async () => {
    const wrapper = mountSpinbox({ value: 5, min: 1, max: 100 })
    const input = findInput(wrapper)
    const event = new InputEvent('beforeinput', { data: '7', cancelable: true })
    input.element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(false)
  })

  test('blocks pasted strings containing non-digits', async () => {
    const wrapper = mountSpinbox({ value: 5, min: 1, max: 100 })
    const input = findInput(wrapper)
    const event = new InputEvent('beforeinput', { data: '12.5', cancelable: true })
    input.element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
  })

  test('beforeinput with null data (e.g. backspace) is allowed', async () => {
    const wrapper = mountSpinbox({ value: 5, min: 1, max: 100 })
    const input = findInput(wrapper)
    const event = new InputEvent('beforeinput', { data: null, cancelable: true })
    input.element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(false)
  })

  // ── Container is not a label (regression) ──────────────────────────────────

  test('container is a div, not a label, so clicks do not bubble to decrement', () => {
    const wrapper = mountSpinbox({ value: 5 })
    const container = wrapper.find('[data-testid="ui-kit-spinbox-container"]')
    expect(container.element.tagName).toBe('DIV')
  })

  // ── Arrow key stepping ─────────────────────────────────────────

  test('ArrowUp on the focused input steps the value up by step', async () => {
    const wrapper = mountSpinbox({ value: 5, step: 1 })
    const input = findInput(wrapper)
    await input.trigger('keydown', { key: 'ArrowUp' })
    expect(wrapper.emitted('update:value')).toEqual([[6]])
  })

  test('ArrowDown on the focused input steps the value down by step', async () => {
    const wrapper = mountSpinbox({ value: 5, step: 1 })
    const input = findInput(wrapper)
    await input.trigger('keydown', { key: 'ArrowDown' })
    expect(wrapper.emitted('update:value')).toEqual([[4]])
  })

  test('ArrowUp respects max and does not emit past it', async () => {
    const wrapper = mountSpinbox({ value: 10, max: 10, step: 1 })
    const input = findInput(wrapper)
    await input.trigger('keydown', { key: 'ArrowUp' })
    expect(wrapper.emitted('update:value')).toBeUndefined()
  })

  test('ArrowDown respects min and does not emit past it', async () => {
    const wrapper = mountSpinbox({ value: 1, min: 1, step: 1 })
    const input = findInput(wrapper)
    await input.trigger('keydown', { key: 'ArrowDown' })
    expect(wrapper.emitted('update:value')).toBeUndefined()
  })

  // ── ui.rejected at the bound ────────────────────────────────

  test('ArrowUp at max fires ui.rejected, not ui.select', async () => {
    const wrapper = mountSpinbox({ value: 10, max: 10, step: 1 })
    mockEmitSfx.mockClear()
    await findInput(wrapper).trigger('keydown', { key: 'ArrowUp' })
    expect(mockEmitSfx).toHaveBeenCalledWith('ui.rejected')
    expect(mockEmitSfx).not.toHaveBeenCalledWith('ui.select')
  })

  test('ArrowDown at min fires ui.rejected, not ui.select', async () => {
    const wrapper = mountSpinbox({ value: 1, min: 1, step: 1 })
    mockEmitSfx.mockClear()
    await findInput(wrapper).trigger('keydown', { key: 'ArrowDown' })
    expect(mockEmitSfx).toHaveBeenCalledWith('ui.rejected')
    expect(mockEmitSfx).not.toHaveBeenCalledWith('ui.select')
  })

  // ── Defaults ──────────────────────────────────────────────────────────────

  test('with no min/max, both buttons are enabled by default', () => {
    const wrapper = mountSpinbox({ value: 0 })
    expect(findDecrement(wrapper).attributes('disabled')).toBe('false')
    expect(findIncrement(wrapper).attributes('disabled')).toBe('false')
  })

  test('default step is 1', async () => {
    const wrapper = mountSpinbox({ value: 5 })
    await findIncrement(wrapper).trigger('click')
    expect(wrapper.emitted('update:value')).toEqual([[6]])
  })
})

// ── Button clickability (regression: captureMode removed) ─────────────────

function mountSpinboxButton(props = {}) {
  return mount(SpinboxButton, { props: { icon: 'chevron-up', ...props } })
}

describe('SpinboxButton', () => {
  beforeEach(() => {
    mockEmitSfx.mockClear()
    coarseRef.value = false
    fineRef.value = true
  })

  test('clicking the button emits click on a fine-pointer device', async () => {
    const wrapper = mountSpinboxButton()
    await wrapper.find('button').trigger('click')
    expect(wrapper.emitted('click')).toHaveLength(1)
  })

  test('disabled button does not emit click', async () => {
    const wrapper = mountSpinboxButton({ disabled: true })
    await wrapper.find('button').trigger('click')
    expect(wrapper.emitted('click')).toBeUndefined()
  })

  // ── Kit-standard tap feedback ──────────────────────────────
  // TARO-242: steppers route through the kit's staged-tap path instead of the
  // old ad-hoc emitSfx('select') + active:scale-95. The sound itself stays
  // 'select' — only the path it travels changed.

  test('clicking the button plays the ui.select press sfx through the staged-tap path', async () => {
    const wrapper = mountSpinboxButton()
    await wrapper.find('button').trigger('click')
    expect(mockEmitSfx).toHaveBeenCalledWith('ui.select')
  })

  test('plays the press sfx exactly once per click (no double sound)', async () => {
    const wrapper = mountSpinboxButton()
    await wrapper.find('button').trigger('click')
    expect(mockEmitSfx).toHaveBeenCalledTimes(1)
  })

  test('disabled button plays no press sfx', async () => {
    const wrapper = mountSpinboxButton({ disabled: true })
    await wrapper.find('button').trigger('click')
    expect(mockEmitSfx).not.toHaveBeenCalled()
  })

  test('sets data-tap-active while a coarse-pointer tap is in flight', async () => {
    coarseRef.value = true
    const wrapper = mountSpinboxButton()
    const p = wrapper.find('button').trigger('click')
    await Promise.resolve()
    expect(wrapper.find('button').attributes('data-tap-active')).toBe('true')
    await p
  })

  test('data-tap-active is absent at rest', () => {
    const wrapper = mountSpinboxButton()
    expect(wrapper.find('button').attributes('data-tap-active')).toBeUndefined()
  })
})

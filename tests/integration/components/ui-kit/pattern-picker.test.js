import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { PatternPicker } from '@tests/support/components/ui-kit/pattern-picker/pattern-picker'

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))
vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx }))

const SUPPORTED_PATTERNS = ['diagonal-stripes', 'wave', 'aztec']

function makePicker(props = {}) {
  return PatternPicker.mount({
    shallow: true,
    props: {
      label: 'Pattern',
      supported_patterns: SUPPORTED_PATTERNS,
      selected_pattern: undefined,
      ...props
    }
  })
}

beforeEach(() => {
  mockEmitSfx.mockClear()
})

describe('UiPatternPicker', () => {
  test('renders one option per supported pattern', () => {
    const wrapper = makePicker()
    SUPPORTED_PATTERNS.forEach((pattern) => {
      expect(wrapper.option(pattern).exists()).toBe(true)
    })
  })

  test('marks the selected pattern with data-selected', () => {
    const wrapper = makePicker({ selected_pattern: 'wave' })
    expect(wrapper.option('wave').attributes('data-selected')).toBe('true')
    expect(wrapper.option('diagonal-stripes').attributes('data-selected')).toBeUndefined()
  })

  test('clicking an unselected pattern emits update:pattern', async () => {
    const wrapper = makePicker({ selected_pattern: 'wave' })
    await wrapper.option('aztec').trigger('click')

    expect(wrapper.emitted('update:pattern')).toEqual([['aztec']])
    expect(mockEmitSfx).toHaveBeenCalledTimes(1)
  })

  test('clicking the already-selected pattern does not emit', async () => {
    const wrapper = makePicker({ selected_pattern: 'wave' })
    await wrapper.option('wave').trigger('click')

    expect(wrapper.emitted('update:pattern')).toBeUndefined()
    // Still plays the powerdown sfx on the no-op.
    expect(mockEmitSfx).toHaveBeenCalledTimes(1)
  })

  test('swatches set a swatch-specific --bgx-size', () => {
    const wrapper = makePicker()
    const swatch = wrapper.option('aztec')
    expect(swatch.attributes('style') || '').toContain('--bgx-size')
  })

  test('colours the selection tick with the accent-text token, not a fixed neutral', () => {
    const wrapper = makePicker({ selected_pattern: 'wave' })
    const tick = wrapper.tick('wave')
    expect(tick.classes()).toContain('text-(--color-accent-text)')
  })
})

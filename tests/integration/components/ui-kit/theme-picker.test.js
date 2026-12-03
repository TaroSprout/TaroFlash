import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { ThemePicker } from '@tests/support/components/ui-kit/theme-picker/theme-picker'

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))
vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx }))

const DEFAULT_PALETTES = ['blue', 'green', 'pink', 'red']

function makePicker(props = {}) {
  return ThemePicker.mount({
    shallow: true,
    props: {
      label: 'Theme',
      supported_palettes: DEFAULT_PALETTES,
      palette: undefined,

      ...props
    }
  })
}

beforeEach(() => {
  mockEmitSfx.mockClear()
})

describe('UiThemePicker', () => {
  test('renders the provided label', () => {
    const wrapper = makePicker({ label: 'Card theme' })
    expect(wrapper.label.text()).toBe('Card theme')
  })

  test('renders one button per supported palette option', () => {
    const wrapper = makePicker()
    DEFAULT_PALETTES.forEach((option) => {
      const btn = wrapper.option(option)
      expect(btn.exists()).toBe(true)
      expect(btn.attributes('data-palette')).toBe(option)
    })
  })

  test('clicking an unselected option emits update:palette with the option value', async () => {
    const wrapper = makePicker({ palette: 'blue' })
    await wrapper.option('green').trigger('click')

    expect(wrapper.emitted('update:palette')).toEqual([['green']])
    expect(mockEmitSfx).toHaveBeenCalledTimes(1)
  })

  test('clicking the already-selected option does not emit update:palette', async () => {
    const wrapper = makePicker({ palette: 'blue' })
    await wrapper.option('blue').trigger('click')

    expect(wrapper.emitted('update:palette')).toBeUndefined()
    expect(mockEmitSfx).toHaveBeenCalledTimes(1)
  })

  test('colours the selection tick with the accent-text token, not a fixed neutral', () => {
    const wrapper = makePicker({ palette: 'blue' })
    const tick = wrapper.tick('blue')
    expect(tick.classes()).toContain('text-(--color-accent-text)')
  })
})

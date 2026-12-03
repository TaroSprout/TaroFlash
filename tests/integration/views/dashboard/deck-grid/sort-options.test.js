import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))
vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx }))

import { DeckGridSortOptions } from '@tests/support/views/dashboard/sections/deck-grid/sort-options/sort-options.js'

const OPTION_KEYS = ['custom', 'date-created', 'last-updated']

function mount(props) {
  return DeckGridSortOptions.mount({ shallow: true, props })
}

beforeEach(() => {
  mockEmitSfx.mockClear()
})

describe('DeckGridSortOptions — options rendered', () => {
  test('renders exactly 3 options', () => {
    const wrapper = mount()
    expect(OPTION_KEYS.every((key) => wrapper.option(key).exists())).toBe(true)
    expect(wrapper.options).toHaveLength(3)
  })
})

describe('DeckGridSortOptions — selected default', () => {
  test('defaults to custom when selected is omitted', () => {
    const wrapper = mount()
    expect(wrapper.option('custom').attributes('data-active')).toBe('true')
  })

  test('only custom has data-active=true by default, others are false', () => {
    const wrapper = mount()
    const others = OPTION_KEYS.filter((key) => key !== 'custom')
    others.forEach((key) => {
      expect(wrapper.option(key).attributes('data-active')).toBe('false')
    })
  })
})

describe('DeckGridSortOptions — selected prop drives data-active', () => {
  test('marks only the matching option as data-active=true', () => {
    const wrapper = mount({ selected: 'last-updated' })

    expect(wrapper.option('last-updated').attributes('data-active')).toBe('true')

    OPTION_KEYS.filter((key) => key !== 'last-updated').forEach((key) => {
      expect(wrapper.option(key).attributes('data-active')).toBe('false')
    })
  })
})

describe('DeckGridSortOptions — click behavior', () => {
  test('clicking a non-selected option emits select with that key and plays ui.press', async () => {
    const wrapper = mount({ selected: 'custom' })

    await wrapper.option('date-created').trigger('click')

    expect(wrapper.emitted('select')).toEqual([['date-created']])
    expect(mockEmitSfx).toHaveBeenCalledWith('ui.press')
  })

  test('clicking the currently selected option still emits select but plays ui.deselect', async () => {
    const wrapper = mount({ selected: 'custom' })

    await wrapper.option('custom').trigger('click')

    expect(wrapper.emitted('select')).toEqual([['custom']])
    expect(mockEmitSfx).toHaveBeenCalledWith('ui.deselect')
  })
})

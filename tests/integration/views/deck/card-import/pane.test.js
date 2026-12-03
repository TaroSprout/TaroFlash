import { describe, test, expect, vi } from 'vite-plus/test'
import { nextTick, ref } from 'vue'

const { columnState } = vi.hoisted(() => ({ columnState: {} }))
vi.mock('@/layout-context/column-width', () => {
  columnState.atLeast = vi.fn()
  columnState.useColumnWidth = vi.fn(() => ({ atLeast: columnState.atLeast }))
  return { useColumnWidth: columnState.useColumnWidth }
})

import { CardImportPane } from '@tests/support/views/deck/sections/card-import/pane/pane'
import { cardImportKey } from '@/views/deck/composables/card-import'

function makeDraft({ has_cards = false, layout = 'grid' } = {}) {
  return { has_cards: ref(has_cards), layout: ref(layout) }
}

function mount(draft = makeDraft(), isMobile = false) {
  columnState.roomy = ref(!isMobile)
  columnState.atLeast.mockReturnValue(columnState.roomy)
  return CardImportPane.mount({ shallow: true, global: { provide: { [cardImportKey]: draft } } })
}

describe('card-import/pane', () => {
  test('shows the empty state when there are no cards', () => {
    const wrapper = mount(makeDraft({ has_cards: false }))
    expect(wrapper.empty.exists()).toBe(true)
    expect(wrapper.preview_grid.exists()).toBe(false)
    expect(wrapper.preview_list.exists()).toBe(false)
  })

  test('shows the grid preview by default once cards are loaded', () => {
    const wrapper = mount(makeDraft({ has_cards: true, layout: 'grid' }))
    expect(wrapper.empty.exists()).toBe(false)
    expect(wrapper.preview_grid.exists()).toBe(true)
  })

  test('shows the list preview when layout is list on a wide screen', () => {
    const wrapper = mount(makeDraft({ has_cards: true, layout: 'list' }), false)
    expect(wrapper.preview_list.exists()).toBe(true)
    expect(wrapper.preview_grid.exists()).toBe(false)
  })

  test('a narrow screen always shows the grid preview, even when layout is list', () => {
    const wrapper = mount(makeDraft({ has_cards: true, layout: 'list' }), true)
    expect(wrapper.preview_grid.exists()).toBe(true)
    expect(wrapper.preview_list.exists()).toBe(false)
  })

  test('reads the injected content column against the md token', () => {
    mount()
    expect(columnState.useColumnWidth).toHaveBeenCalledWith('content')
    expect(columnState.atLeast).toHaveBeenCalledWith('--column-content-md')
  })

  test('the preview swaps to the grid when the column drops below md', async () => {
    const wrapper = mount(makeDraft({ has_cards: true, layout: 'list' }), false)
    expect(wrapper.preview_list.exists()).toBe(true)

    columnState.roomy.value = false
    await nextTick()

    expect(wrapper.preview_grid.exists()).toBe(true)
  })
})

import { describe, test, expect, vi } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import { ref } from 'vue'

const { columnState } = vi.hoisted(() => ({ columnState: {} }))
vi.mock('@/composables/ui/column-width', () => {
  columnState.atLeast = vi.fn()
  columnState.useColumnWidth = vi.fn(() => ({ atLeast: columnState.atLeast }))
  return { useColumnWidth: columnState.useColumnWidth }
})

import Pane from '@/views/deck/card-import/pane.vue'
import { cardImportKey } from '@/views/deck/composables/card-import'

function makeDraft({ has_cards = false, layout = 'grid' } = {}) {
  return { has_cards: ref(has_cards), layout: ref(layout) }
}

function mount(draft = makeDraft(), isMobile = false) {
  columnState.roomy = ref(!isMobile)
  columnState.atLeast.mockReturnValue(columnState.roomy)
  return shallowMount(Pane, { global: { provide: { [cardImportKey]: draft } } })
}

describe('card-import/pane', () => {
  test('shows the empty state when there are no cards', () => {
    const wrapper = mount(makeDraft({ has_cards: false }))
    expect(wrapper.find('[data-testid="card-import-pane__empty"]').exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'PreviewGrid' }).exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'PreviewList' }).exists()).toBe(false)
  })

  test('shows the grid preview by default once cards are loaded', () => {
    const wrapper = mount(makeDraft({ has_cards: true, layout: 'grid' }))
    expect(wrapper.find('[data-testid="card-import-pane__empty"]').exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'PreviewGrid' }).exists()).toBe(true)
  })

  test('shows the list preview when layout is list on a wide screen', () => {
    const wrapper = mount(makeDraft({ has_cards: true, layout: 'list' }), false)
    expect(wrapper.findComponent({ name: 'PreviewList' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'PreviewGrid' }).exists()).toBe(false)
  })

  test('a narrow screen always shows the grid preview, even when layout is list', () => {
    const wrapper = mount(makeDraft({ has_cards: true, layout: 'list' }), true)
    expect(wrapper.findComponent({ name: 'PreviewGrid' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'PreviewList' }).exists()).toBe(false)
  })

  test('measures its own content column against the md token', () => {
    const wrapper = mount()
    expect(columnState.useColumnWidth).toHaveBeenCalledWith(expect.anything(), 'content')
    expect(columnState.useColumnWidth.mock.calls.at(-1)[0].value).toBe(wrapper.element)
    expect(columnState.atLeast).toHaveBeenCalledWith('--column-content-md')
  })

  test('the preview swaps to the grid when the column drops below md', async () => {
    const wrapper = mount(makeDraft({ has_cards: true, layout: 'list' }), false)
    expect(wrapper.findComponent({ name: 'PreviewList' }).exists()).toBe(true)

    columnState.roomy.value = false
    await wrapper.vm.$nextTick()

    expect(wrapper.findComponent({ name: 'PreviewGrid' }).exists()).toBe(true)
  })
})

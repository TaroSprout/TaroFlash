import '@/styles/main.css'
import { describe, test, expect, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { ref } from 'vue'

import { PreviewGrid } from '@tests/support/views/deck/sections/card-import/preview-grid/preview-grid'
import { cardEditorKey } from '@/views/deck/composables'
import { cardImportKey } from '@/views/deck/composables/card-import'

let host
let wrapper

function mount(cards = []) {
  host = document.createElement('div')
  host.style.width = '1000px'
  document.body.appendChild(host)

  wrapper = PreviewGrid.mount({
    shallow: true,
    attachTo: host,
    global: {
      provide: {
        [cardEditorKey]: { card_attributes: ref({ front: {}, back: {} }) },
        [cardImportKey]: { cards: ref(cards) }
      }
    }
  })

  return wrapper
}

afterEach(() => {
  wrapper?.unmount()
  host?.remove()
})

describe('card-import/preview-grid', () => {
  test('renders the grid root and viewport', () => {
    const wrapper = mount([])
    expect(wrapper.root.exists()).toBe(true)
    expect(wrapper.viewport.exists()).toBe(true)
  })

  test('renders one item per card, front side only', async () => {
    const wrapper = mount([
      { front_text: 'q1', back_text: 'a1' },
      { front_text: 'q2', back_text: 'a2' },
      { front_text: 'q3', back_text: 'a3' }
    ])
    await flushPromises()
    const items = wrapper.items
    expect(items).toHaveLength(3)
    const cardComponent = wrapper.entries[0].card
    expect(cardComponent.props('side')).toBe('front')
    expect(cardComponent.props('front_text')).toBe('q1')
  })

  test('renders no items when there are no cards', () => {
    const wrapper = mount([])
    expect(wrapper.items).toHaveLength(0)
  })

  test('lays the items out as a native css grid', async () => {
    const wrapper = mount([
      { front_text: 'q1', back_text: 'a1' },
      { front_text: 'q2', back_text: 'a2' }
    ])
    await flushPromises()

    const grid = wrapper.grid.element
    expect(getComputedStyle(grid).display).toBe('grid')
  })

  test('sizes the viewport to the virtualized rows once the grid has been measured', async () => {
    const wrapper = mount([
      { front_text: 'q1', back_text: 'a1' },
      { front_text: 'q2', back_text: 'a2' }
    ])
    await flushPromises()

    const viewport = wrapper.viewport.element
    const grid = wrapper.grid.element
    const item = wrapper.item.element
    const row_gap = parseFloat(getComputedStyle(grid).rowGap) || 0
    expect(parseFloat(viewport.style.height)).toBeCloseTo(item.offsetHeight + row_gap, 0)
  })
})

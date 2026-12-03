import { describe, test, expect } from 'vite-plus/test'
import { ref } from 'vue'
import { PreviewList } from '@tests/support/views/deck/sections/card-import/preview-list/preview-list'
import { cardEditorKey } from '@/views/deck/composables'
import { cardImportKey } from '@/views/deck/composables/card-import'

function mount(cards = []) {
  return PreviewList.mount({
    shallow: true,
    global: {
      provide: {
        [cardEditorKey]: { card_attributes: ref({ front: {}, back: {} }) },
        [cardImportKey]: { cards: ref(cards) }
      }
    }
  })
}

describe('card-import/preview-list', () => {
  test('renders the list root and viewport', () => {
    const wrapper = mount([])
    expect(wrapper.root.exists()).toBe(true)
    expect(wrapper.viewport.exists()).toBe(true)
  })

  test('renders one row per card, front and back side by side', () => {
    const wrapper = mount([
      { front_text: 'q1', back_text: 'a1' },
      { front_text: 'q2', back_text: 'a2' }
    ])
    const rows = wrapper.rows
    expect(rows).toHaveLength(2)
    const cardsInFirstRow = wrapper.entries[0].cards
    expect(cardsInFirstRow).toHaveLength(2)
    expect(cardsInFirstRow[0].props('side')).toBe('front')
    expect(cardsInFirstRow[1].props('side')).toBe('back')
    expect(cardsInFirstRow[0].props('front_text')).toBe('q1')
  })

  test('renders no rows when there are no cards', () => {
    const wrapper = mount([])
    expect(wrapper.rows).toHaveLength(0)
  })
})

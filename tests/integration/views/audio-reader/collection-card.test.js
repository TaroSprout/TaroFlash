import { describe, test, expect } from 'vite-plus/test'
import { CollectionCard } from '@tests/support/views/audio-reader/sections/collection-card/collection-card'

const COLLECTION = {
  id: 1,
  title: 'JLPT N5',
  lesson_count: 3,
  created_at: '2026-06-01T00:00:00Z'
}

function mountCard(collection = COLLECTION) {
  return CollectionCard.mount({ props: { collection } })
}

describe('CollectionCard', () => {
  describe('content rendering', () => {
    test('renders the collection title', () => {
      const wrapper = mountCard()
      expect(wrapper.title.text()).toBe('JLPT N5')
    })

    test('renders pluralized lesson count for count 3', () => {
      const wrapper = mountCard()
      expect(wrapper.count.text()).toBe('3 lessons')
    })

    test('renders singular lesson count for count 1', () => {
      const wrapper = mountCard({ ...COLLECTION, lesson_count: 1 })
      expect(wrapper.count.text()).toBe('1 lesson')
    })

    test('renders a date in collection-card__date', () => {
      const wrapper = mountCard()
      expect(wrapper.date.text()).not.toBe('')
    })

    test('stamps the constant data-station="panel"', () => {
      const wrapper = mountCard()
      expect(wrapper.attr('data-station')).toBe('panel')
    })
  })

  describe('interactions', () => {
    test('clicking collection-card__open emits "open"', async () => {
      const wrapper = mountCard()
      await wrapper.open.trigger('click')
      expect(wrapper.emitted('open')).toBeTruthy()
    })

    test('clicking collection-card__edit emits "edit"', async () => {
      const wrapper = mountCard()
      await wrapper.edit.trigger('click')
      expect(wrapper.emitted('edit')).toBeTruthy()
    })
  })
})

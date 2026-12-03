import { describe, test, expect } from 'vite-plus/test'
import { DeckHeroDetails } from '@tests/support/views/deck/sections/deck-hero/details/details'

function mount(deck = {}) {
  return DeckHeroDetails.mount({
    shallow: true,
    props: { deck: { id: 1, title: 'd', card_count: 10, ...deck } }
  })
}

describe('deck-hero/details', () => {
  test('renders the deck description', () => {
    const wrapper = mount({ description: 'My description' })
    expect(wrapper.description.text()).toBe('My description')
  })
})

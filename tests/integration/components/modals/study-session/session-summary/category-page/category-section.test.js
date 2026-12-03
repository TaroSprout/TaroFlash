import { describe, test, expect } from 'vite-plus/test'
import { CategorySection } from '@tests/support/views/study-session/sections/session-summary/category-page/category-section/category-section.js'

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeCard(overrides = {}) {
  return { id: 1, deck_id: 1, front_text: 'Q', back_text: 'A', state: 'passed', ...overrides }
}

function mountSection(props = {}) {
  return CategorySection.mount({ props: { name: 'correct', cards: [], ...props }, shallow: true })
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('CategorySection', () => {
  test('renders the section keyed by name', () => {
    const wrapper = mountSection({ name: 'stuck' })
    expect(wrapper.section('stuck').exists()).toBe(true)
  })

  describe('heading', () => {
    test('renders a divider with the heading when provided', () => {
      const wrapper = mountSection({ name: 'correct', heading: 'Correct' })
      expect(wrapper.heading('correct').exists()).toBe(true)
    })

    test('omits the divider when no heading is provided', () => {
      const wrapper = mountSection({ name: 'new' })
      expect(wrapper.heading('new').exists()).toBe(false)
    })
  })

  test('renders one summary-card per card', () => {
    const cards = [makeCard({ id: 1 }), makeCard({ id: 2 }), makeCard({ id: 3 })]
    const wrapper = mountSection({ name: 'new', cards })

    expect(wrapper.summary_cards).toHaveLength(3)
  })

  test('renders no summary-cards when cards is empty', () => {
    const wrapper = mountSection({ name: 'new', cards: [] })
    expect(wrapper.summary_cards).toHaveLength(0)
  })
})

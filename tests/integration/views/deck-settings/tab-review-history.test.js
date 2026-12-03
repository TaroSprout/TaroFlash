import { describe, test, expect } from 'vite-plus/test'
import { TabReviewHistory } from '@tests/support/views/deck-settings/sections/tab-review-history/tab-review-history'

function makeTab() {
  return TabReviewHistory.mount({
    global: {
      mocks: { $t: (k) => k }
    }
  })
}

describe('TabReviewHistory', () => {
  test('renders the tab-review-history container', () => {
    const wrapper = makeTab()
    expect(wrapper.root.exists()).toBe(true)
  })

  // placeholder tab renders the coming-soon copy
  test('renders the coming-soon placeholder copy', () => {
    const wrapper = makeTab()
    const placeholder = wrapper.placeholder
    expect(placeholder.exists()).toBe(true)
    expect(placeholder.text()).toBe('Coming very soon')
  })
})

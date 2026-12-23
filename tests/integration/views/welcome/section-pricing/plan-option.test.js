import { describe, test, expect } from 'vite-plus/test'
import { defineComponent, h } from 'vue'

// ── Stubs ──────────────────────────────────────────────────────────────────────

const UiIconStub = defineComponent({
  name: 'UiIcon',
  props: ['src'],
  setup(props) {
    return () => h('span', { 'data-testid': 'ui-icon', 'data-src': props.src })
  }
})

// ── Import ─────────────────────────────────────────────────────────────────────

import { PlanOption } from '@tests/support/views/welcome/sections/section-pricing/plan-option/plan-option'

const defaults = {
  planId: 'free',
  name: 'Pocket Player',
  price: 'Free',
  features: []
}

const options = (props = {}) => ({
  shallow: true,
  props: { ...defaults, ...props },
  global: {
    stubs: { UiIcon: UiIconStub }
  }
})

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('PlanOption — structure', () => {
  test('renders the plan-option root element', () => {
    const option = PlanOption.mount(options())
    expect(option.exists).toBe(true)
  })

  test('renders the plan name', () => {
    const option = PlanOption.mount(options({ name: 'Deck Builder' }))
    expect(option.name.text()).toBe('Deck Builder')
  })

  test('stamps the constant data-station="panel"', () => {
    const option = PlanOption.mount(options())
    expect(option.attr('data-station')).toBe('panel')
  })

  test('renders the price as raw html (v-html)', () => {
    const option = PlanOption.mount(options({ price: '$8<span>/month</span>' }))
    const price = option.price
    expect(price.html()).toContain('$8')
    expect(option.price_markup.exists()).toBe(true)
  })

  test('renders the divider', () => {
    const option = PlanOption.mount(options())
    expect(option.divider.exists()).toBe(true)
  })
})

// ── Feature list ───────────────────────────────────────────────────────────────

describe('PlanOption — feature list', () => {
  test('renders one list item per feature', () => {
    const option = PlanOption.mount(
      options({
        features: [{ key: 'review-history', count: 1 }, { key: 'deck-images' }]
      })
    )
    expect(option.items).toHaveLength(2)
  })

  test('interpolates count into the feature label when count is set', () => {
    const option = PlanOption.mount(
      options({
        planId: 'free',
        features: [{ key: 'review-history', count: 1 }]
      })
    )
    expect(option.text()).toContain('1 month of review history')
  })

  test('omits the count arg when feature.count is null', () => {
    const option = PlanOption.mount(
      options({
        planId: 'free',
        features: [{ key: 'deck-images' }]
      })
    )
    expect(option.text()).toContain('Upload your own deck covers')
  })

  test('renders a checkmark icon for a feature with ok !== false', () => {
    const option = PlanOption.mount(options({ features: [{ key: 'deck-images' }] }))
    const item = option.items[0]
    expect(item.attr('data-ok')).toBeUndefined()
    expect(item.icon.exists()).toBe(true)
  })

  test('marks a feature with ok === false via data-ok and renders no checkmark', () => {
    const option = PlanOption.mount(
      options({
        planId: 'free',
        features: [{ key: 'no-card-images', ok: false }]
      })
    )
    const item = option.items[0]
    expect(item.attr('data-ok')).toBe('false')
    expect(item.icon.exists()).toBe(false)
  })
})

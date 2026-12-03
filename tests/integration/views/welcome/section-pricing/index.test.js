import { describe, test, expect } from 'vite-plus/test'
import { defineComponent, h } from 'vue'

// ── Stubs ──────────────────────────────────────────────────────────────────────

const SectionHeaderStub = defineComponent({
  name: 'SectionHeader',
  props: ['heading', 'subtitle'],
  setup(props) {
    return () => h('div', { 'data-testid': 'section-header' }, props.heading)
  }
})

const PlanGridStub = defineComponent({
  name: 'PlanGrid',
  setup: () => slotStub('plan-grid')
})

// ── Import ─────────────────────────────────────────────────────────────────────

import { SectionPricing } from '@tests/support/views/welcome/sections/section-pricing/section-pricing'
import { slotStub } from '@tests/helpers/slot-stub'

const options = {
  shallow: true,
  global: { stubs: { SectionHeader: SectionHeaderStub, PlanGrid: PlanGridStub } }
}

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('SectionPricing', () => {
  test('renders the pricing section container', () => {
    const pricing = SectionPricing.mount(options)
    expect(pricing.exists).toBe(true)
  })

  test('renders the section header with the pricing heading/subtitle', () => {
    const pricing = SectionPricing.mount(options)
    expect(pricing.header.props()).toMatchObject({
      heading: "Pay if you can. Play for free if you can't.",
      subtitle: 'The free plan is genuinely usable. Paid plans help keep the project going.'
    })
  })

  test('renders the plan grid', () => {
    const pricing = SectionPricing.mount(options)
    expect(pricing.plan_grid.exists).toBe(true)
  })

  test('renders the footnote', () => {
    const pricing = SectionPricing.mount(options)
    const footnote = pricing.footnote
    expect(footnote.exists()).toBe(true)
    expect(footnote.text()).toContain('one person!')
  })
})

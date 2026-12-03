import { describe, test, expect } from 'vite-plus/test'
import { defineComponent, h, useAttrs } from 'vue'
import { PLANS } from '@/config/plans'

// ── Stubs ──────────────────────────────────────────────────────────────────────

const PlanOptionStub = defineComponent({
  name: 'PlanOption',
  inheritAttrs: false,
  props: {
    planId: String,
    name: String,
    price: String,
    features: { type: Array, default: () => [] }
  },
  setup(props) {
    const attrs = useAttrs()
    return () =>
      h('div', {
        ...attrs,
        'data-testid': `plan-option-${props.planId}`,
        'data-name': props.name,
        'data-price': props.price,
        'data-feature-count': props.features.length
      })
  }
})

// ── Import ─────────────────────────────────────────────────────────────────────

import { PlanGrid } from '@tests/support/views/welcome/sections/section-pricing/plan-grid/plan-grid'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

const options = {
  shallow: true,
  global: { stubs: { PlanOption: PlanOptionStub } }
}

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('PlanGrid', () => {
  test('renders the plan-grid root element', () => {
    const grid = PlanGrid.mount(options)
    expect(grid.exists).toBe(true)
  })

  test('renders exactly two plan options', () => {
    const grid = PlanGrid.mount(options)
    expect(grid.plan_options).toHaveLength(2)
  })

  test('free plan option uses PLANS.free.displayName and features', () => {
    const grid = PlanGrid.mount(options)
    const free = SlotProbe.in(grid, 'plan-option-free').root
    expect(free.attributes('data-name')).toBe(PLANS.free.displayName)
    expect(Number(free.attributes('data-feature-count'))).toBe(PLANS.free.features.length)
  })

  test('paid plan option uses PLANS.paid.displayName and features', () => {
    const grid = PlanGrid.mount(options)
    const paid = SlotProbe.in(grid, 'plan-option-paid').root
    expect(paid.attributes('data-name')).toBe(PLANS.paid.displayName)
    expect(Number(paid.attributes('data-feature-count'))).toBe(PLANS.paid.features.length)
  })

  test('paid plan price includes PLANS.paid.monthlyPriceUsd', () => {
    const grid = PlanGrid.mount(options)
    const paid = SlotProbe.in(grid, 'plan-option-paid').root
    expect(paid.attributes('data-price')).toContain(String(PLANS.paid.monthlyPriceUsd))
  })
})

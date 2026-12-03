import { describe, test, expect } from 'vite-plus/test'
import { h } from 'vue'
import { PlanPill } from '@tests/support/views/settings/sections/tab-subscription/plan-pill/plan-pill'
import { slotStub } from '@tests/helpers/slot-stub'

function makePlanPill(props = {}, slots = {}) {
  return PlanPill.mount({
    shallow: true,
    props,
    slots
  })
}

// ── Default / loaded state ────────────────────────────────────────────────────

describe('plan-pill — loaded state', () => {
  test('renders the plan name', () => {
    const wrapper = makePlanPill({ name: 'Builder' })
    expect(wrapper.name.text()).toBe('Builder')
  })

  test('renders the cost when cost prop is set', () => {
    const wrapper = makePlanPill({ name: 'Builder', cost: '$10.00 / month' })
    expect(wrapper.cost_value.exists()).toBe(true)
    expect(wrapper.cost_value.text()).toBe('$10.00 / month')
  })

  test('omits cost section when cost is null', () => {
    const wrapper = makePlanPill({ name: 'Builder', cost: null })
    expect(wrapper.cost.exists()).toBe(false)
  })

  test('renders status badge as a separate element when status prop is set', () => {
    const wrapper = makePlanPill({ name: 'Builder', status: 'Active' })
    expect(wrapper.status.exists()).toBe(true)
    expect(wrapper.status.text()).toBe('Active')
  })

  test('omits status badge when status is null', () => {
    const wrapper = makePlanPill({ name: 'Builder', status: null })
    expect(wrapper.status.exists()).toBe(false)
  })

  test('renders description when description prop is set', () => {
    const wrapper = makePlanPill({ name: 'Builder', description: 'Renews Jan 1' })
    expect(wrapper.description.text()).toBe('Renews Jan 1')
  })

  test('omits description when description is null', () => {
    const wrapper = makePlanPill({ name: 'Builder', description: null })
    expect(wrapper.description.exists()).toBe(false)
  })

  test('renders the actions slot when not loading', () => {
    const wrapper = makePlanPill(
      { name: 'Builder', loading: false },
      { actions: slotStub('actions-slot-content', 'Cancel', 'button') }
    )
    expect(wrapper.actions.exists()).toBe(true)
    expect(wrapper.actions_slot_content.exists()).toBe(true)
  })
})

// ── Loading state ─────────────────────────────────────────────────────────────

describe('plan-pill — loading state', () => {
  test('body has data-loading=true when loading=true', () => {
    const wrapper = makePlanPill({ loading: true })
    expect(wrapper.body.attributes('data-loading')).toBe('true')
  })

  test('body has data-loading=false when loading=false', () => {
    const wrapper = makePlanPill({ loading: false })
    expect(wrapper.body.attributes('data-loading')).toBe('false')
  })

  test('suppresses the actions slot when loading=true', () => {
    const wrapper = makePlanPill(
      { name: 'Builder', loading: true },
      { actions: slotStub('actions-slot-content', 'Cancel', 'button') }
    )
    expect(wrapper.actions.exists()).toBe(false)
  })

  test('shows plan-pill__skeleton (no primary content) when loading=true', () => {
    const wrapper = makePlanPill({ loading: true })
    expect(wrapper.primary.exists()).toBe(false)
  })

  // shimmer and bgx-diagonal-stripes must coexist on the loading body — the
  // fix's premise is that the sweep now blends over a patterned host instead
  // of the two being mutually exclusive.
  test('keeps the shimmer variant alongside the bgx-diagonal-stripes pattern variant while loading', () => {
    const wrapper = makePlanPill({ loading: true })
    const classes = wrapper.body.classes()
    expect(classes).toContain('data-[loading=true]:shimmer')
    expect(classes).toContain('data-[loading=true]:bgx-diagonal-stripes')
  })
})

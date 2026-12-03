import PlanPillComponent from '@/views/settings/tab-subscription/plan-pill.vue'
import { Section } from '@tests/support/vtu/section'
import { PLAN_PILL } from './selectors.js'

const ACTIONS_SLOT_CONTENT = '[data-testid="actions-slot-content"]'

export class PlanPill extends Section {
  static map = PLAN_PILL
  static component = PlanPillComponent

  get actions() {
    return this.el('actions')
  }

  get actions_slot_content() {
    return this.root.find(ACTIONS_SLOT_CONTENT)
  }

  get body() {
    return this.el('body')
  }

  get primary() {
    return this.el('primary')
  }

  get name() {
    return this.el('name')
  }

  get status() {
    return this.el('status')
  }

  get description() {
    return this.el('description')
  }

  get cost() {
    return this.el('cost')
  }

  get cost_value() {
    return this.el('cost-value')
  }
}

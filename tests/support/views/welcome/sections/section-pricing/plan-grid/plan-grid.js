import PlanGridComponent from '@/views/welcome/section-pricing/plan-grid.vue'
import PlanOptionComponent from '@/views/welcome/section-pricing/plan-option.vue'
import { Section } from '@tests/support/vtu/section'
import { PLAN_GRID } from './selectors.js'

export class PlanGrid extends Section {
  static map = PLAN_GRID
  static component = PlanGridComponent

  get plan_options() {
    return this.children(PlanOptionComponent)
  }
}

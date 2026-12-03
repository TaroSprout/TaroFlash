import SectionPricingComponent from '@/views/welcome/section-pricing/index.vue'
import SectionHeaderComponent from '@/views/welcome/section-header.vue'
import { Section } from '@tests/support/vtu/section'
import { PlanGrid } from './plan-grid/plan-grid.js'
import { WELCOME_PRICING } from './selectors.js'

export class SectionPricing extends Section {
  static map = WELCOME_PRICING
  static component = SectionPricingComponent

  get header() {
    return this.child(SectionHeaderComponent)
  }

  get plan_grid() {
    return new PlanGrid(this)
  }

  get footnote() {
    return this.el('footnote')
  }
}

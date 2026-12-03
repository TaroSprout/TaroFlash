import PlanSectionComponent from '@/views/settings/tab-subscription/plan-section.vue'
import PlanActionsComponent from '@/views/settings/tab-subscription/plan-actions.vue'
import PaidFeaturesComponent from '@/views/settings/tab-subscription/paid-features.vue'
import { Section } from '@tests/support/vtu/section'
import { PlanPill } from '../plan-pill/plan-pill.js'
import { PLAN_SECTION } from './selectors.js'

export class PlanSection extends Section {
  static map = PLAN_SECTION
  static component = PlanSectionComponent

  get error() {
    return this.el('plan-error')
  }

  get plan_pill() {
    return new PlanPill(this)
  }

  get plan_actions() {
    return this.child(PlanActionsComponent)
  }

  get paid_features() {
    return this.child(PaidFeaturesComponent)
  }
}

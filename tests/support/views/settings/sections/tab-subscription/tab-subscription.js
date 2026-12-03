import TabSubscriptionComponent from '@/views/settings/tab-subscription/index.vue'
import PlanSectionComponent from '@/views/settings/tab-subscription/plan-section.vue'
import PaymentMethodsSectionComponent from '@/views/settings/tab-subscription/payment-methods-section.vue'
import { Section } from '@tests/support/vtu/section'
import { TAB_SUBSCRIPTION } from './selectors.js'

const INLINE_BACK_BUTTON = '[data-testid="back-button-stub"]'

export class TabSubscription extends Section {
  static map = TAB_SUBSCRIPTION
  static component = TabSubscriptionComponent

  get plan_section() {
    return this.child(PlanSectionComponent)
  }

  get payment_methods_section() {
    return this.child(PaymentMethodsSectionComponent)
  }

  get inline_back_button() {
    return this.root.find(INLINE_BACK_BUTTON)
  }
}

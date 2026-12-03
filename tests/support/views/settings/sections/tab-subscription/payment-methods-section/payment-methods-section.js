import PaymentMethodsSectionComponent from '@/views/settings/tab-subscription/payment-methods-section.vue'
import { Section } from '@tests/support/vtu/section'
import { PAYMENT_METHODS_SECTION } from './selectors.js'

export class PaymentMethodsSection extends Section {
  static map = PAYMENT_METHODS_SECTION
  static component = PaymentMethodsSectionComponent

  get loading() {
    return this.el('payment-methods-loading')
  }

  get card() {
    return this.el('payment-method-card')
  }

  get empty() {
    return this.el('payment-methods-empty')
  }

  get change() {
    return this.el('payment-methods-change')
  }
}

import PaymentStatusComponent from '@/components/billing/checkout-modal/payment-status.vue'
import { Section } from '@tests/support/vtu/section'
import { PAYMENT_STATUS } from './selectors.js'

export class PaymentStatus extends Section {
  static map = PAYMENT_STATUS
  static component = PaymentStatusComponent

  get loading() {
    return this.el('loading')
  }

  get error() {
    return this.el('error')
  }
}

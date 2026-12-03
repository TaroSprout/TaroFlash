import SuccessViewComponent from '@/components/billing/checkout-modal/success-view.vue'
import { Section } from '@tests/support/vtu/section'
import { SUCCESS_VIEW } from './selectors.js'

export class SuccessView extends Section {
  static map = SUCCESS_VIEW
  static component = SuccessViewComponent

  get success() {
    return this.el('success')
  }

  get success_heading() {
    return this.el('success-heading')
  }

  get success_message() {
    return this.el('success-message')
  }
}

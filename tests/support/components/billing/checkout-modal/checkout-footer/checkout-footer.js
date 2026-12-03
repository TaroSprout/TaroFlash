import CheckoutFooterComponent from '@/components/billing/checkout-modal/checkout-footer.vue'
import { Section } from '@tests/support/vtu/section'
import { CHECKOUT_FOOTER } from './selectors.js'

export class CheckoutFooter extends Section {
  static map = CHECKOUT_FOOTER
  static component = CheckoutFooterComponent

  get footer() {
    return this.el('footer')
  }

  get submit() {
    return this.el('submit')
  }

  get button() {
    return this.child({ name: 'UiButton' })
  }
}

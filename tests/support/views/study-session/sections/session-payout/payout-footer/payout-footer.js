import PayoutFooterComponent from '@/views/study-session/session-payout/payout-footer.vue'
import { Section } from '@tests/support/vtu/section'
import { Paperclips } from '@tests/support/components/ui-kit/paperclips/paperclips.js'
import { PAYOUT_FOOTER } from './selectors.js'

export class PayoutFooter extends Section {
  static map = PAYOUT_FOOTER
  static component = PayoutFooterComponent

  get footer() {
    return this.el('footer')
  }

  get cash_out() {
    return this.el('cash-out')
  }

  get cash_out_chip() {
    return this.el('cash-out-chip')
  }

  get cash_out_amount() {
    return new Paperclips(() => this.cash_out).amount
  }

  get cash_out_chip_amount() {
    return new Paperclips(() => this.cash_out_chip).amount
  }
}

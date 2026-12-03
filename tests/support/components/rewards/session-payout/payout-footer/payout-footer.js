import PayoutFooterComponent from '@/components/rewards/session-payout/payout-footer.vue'
import { Section } from '@tests/support/vtu/section'
import { Paperclips } from '@tests/support/components/ui-kit/paperclips/paperclips.js'
import { PAYOUT_FOOTER } from './selectors.js'

class ScopedPaperclips extends Paperclips {
  static map = { ...Paperclips.map, rootless: true }

  get icons() {
    return this.all('icon')
  }
}

export class PayoutFooter extends Section {
  static map = PAYOUT_FOOTER
  static component = PayoutFooterComponent

  get footer() {
    return this.el('footer')
  }

  get balance() {
    return this.el('balance')
  }

  get balance_after() {
    return this.el('balance-after')
  }

  get cash_out() {
    return this.el('cash-out')
  }

  get cash_out_chip() {
    return this.el('cash-out-chip')
  }

  get close() {
    return this.el('close')
  }

  get cash_out_amount() {
    return new Paperclips(() => this.cash_out).amount
  }

  get cash_out_chip_amount() {
    return new Paperclips(() => this.cash_out_chip).amount
  }

  get balance_paperclips() {
    return new ScopedPaperclips(() => this.balance)
  }

  get balance_after_paperclips() {
    return new ScopedPaperclips(() => this.balance_after)
  }
}

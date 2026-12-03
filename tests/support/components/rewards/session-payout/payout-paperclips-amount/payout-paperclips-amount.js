import PayoutPaperclipsAmountComponent from '@/components/rewards/session-payout/payout-paperclips-amount.vue'
import { Section } from '@tests/support/vtu/section'
import { PAYOUT_PAPERCLIPS_AMOUNT } from './selectors.js'

export class PayoutPaperclipsAmount extends Section {
  static map = PAYOUT_PAPERCLIPS_AMOUNT
  static component = PayoutPaperclipsAmountComponent

  get amount() {
    return this.el('amount')
  }
}

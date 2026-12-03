import PayoutAwardStackComponent from '@/components/rewards/session-payout/payout-award-stack.vue'
import { Section } from '@tests/support/vtu/section'
import { PayoutPaperclipsAmount } from '../payout-paperclips-amount/payout-paperclips-amount.js'
import { PAYOUT_AWARD_STACK } from './selectors.js'

export class PayoutAwardStack extends Section {
  static map = PAYOUT_AWARD_STACK
  static component = PayoutAwardStackComponent

  get awards() {
    return this.el('awards')
  }

  get award_card() {
    return this.el('award-card')
  }

  get award_tilt() {
    return this.el('award-tilt')
  }

  get award_amount() {
    return new PayoutPaperclipsAmount(this).amount
  }

  award(key) {
    return this.keyed('award-', key)
  }

  awards_keyed(prefix) {
    return this.root.findAll(`[data-testid^="${this.keyed_testid('award-', prefix)}"]`)
  }

  in_award(key) {
    return new PayoutAwardStack(() => this.award(key))
  }

  award_card_of(key) {
    return this.in_award(key).award_card
  }

  award_tilt_of(key) {
    return this.in_award(key).award_tilt
  }

  award_image_of(key) {
    return this.award(key).find('[role="img"]')
  }

  award_amount_of(key) {
    return new PayoutPaperclipsAmount(() => this.award(key)).amount
  }
}

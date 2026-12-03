import SessionPayoutComponent from '@/components/rewards/session-payout/index.vue'
import { Section } from '@tests/support/vtu/section'
import { PayoutAwardStack } from './payout-award-stack/payout-award-stack.js'
import { PayoutFooter } from './payout-footer/payout-footer.js'
import { PayoutScore } from './payout-score/payout-score.js'
import { SESSION_PAYOUT } from './selectors.js'

export class SessionPayout extends Section {
  static map = SESSION_PAYOUT
  static component = SessionPayoutComponent

  get content() {
    return this.el('content')
  }

  get score() {
    return new PayoutScore(this)
  }

  get footer() {
    return new PayoutFooter(this)
  }

  get stack() {
    return new PayoutAwardStack(this)
  }

  get content_awards() {
    return new PayoutAwardStack(() => this.content).awards
  }

  get content_footer() {
    return new PayoutFooter(() => this.content).footer
  }
}

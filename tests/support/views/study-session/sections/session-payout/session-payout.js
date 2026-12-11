import SessionPayoutComponent from '@/views/study-session/session-payout/index.vue'
import { Section } from '@tests/support/vtu/section'
import { PayoutAwardRows } from './payout-award-rows/payout-award-rows.js'
import { PayoutFooter } from './payout-footer/payout-footer.js'
import { PayoutLoot } from './payout-loot/payout-loot.js'
import { PayoutScore } from './payout-score/payout-score.js'
import { SESSION_PAYOUT } from './selectors.js'

export class SessionPayout extends Section {
  static map = SESSION_PAYOUT
  static component = SessionPayoutComponent

  get content() {
    return this.el('content')
  }

  get column() {
    return this.el('column')
  }

  get score() {
    return new PayoutScore(this)
  }

  get rows() {
    return new PayoutAwardRows(this)
  }

  get loot() {
    return new PayoutLoot(this)
  }

  get footer() {
    return new PayoutFooter(this)
  }

  get content_rows() {
    return new PayoutAwardRows(() => this.content).awards
  }

  get content_footer() {
    return new PayoutFooter(() => this.content).footer
  }
}

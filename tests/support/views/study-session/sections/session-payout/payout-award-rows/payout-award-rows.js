import PayoutAwardRowsComponent from '@/views/study-session/session-payout/payout-award-rows.vue'
import { Section } from '@tests/support/vtu/section'
import { Paperclips } from '@tests/support/components/ui-kit/paperclips/paperclips.js'
import { PAYOUT_AWARD_ROWS } from './selectors.js'

export class PayoutAwardRows extends Section {
  static map = PAYOUT_AWARD_ROWS
  static component = PayoutAwardRowsComponent

  get awards() {
    return this.el('awards')
  }

  get rows() {
    return this.all('award-row')
  }

  get row_elements() {
    return this.rows.map((row) => row.element)
  }

  get keys() {
    return this.rows.map((row) => row.attributes('data-key'))
  }

  label_of(index) {
    return this.all('award-label')[index]
  }

  paperclips_of(index) {
    return new Paperclips(() => this.rows[index])
  }
}

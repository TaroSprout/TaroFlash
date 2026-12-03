import SummaryCardComponent from '@/views/study-session/session-summary/category-page/summary-card.vue'
import { Section } from '@tests/support/vtu/section'
import { SUMMARY_CARD } from './selectors.js'

const stub = (id) => `[data-testid="${id}"]`

export class SummaryCard extends Section {
  static map = SUMMARY_CARD
  static component = SummaryCardComponent

  get card() {
    return this.el('card')
  }

  get checkbox() {
    return this.el('card-checkbox')
  }

  get menu() {
    return this.el('card-menu')
  }

  get card_stub() {
    return this.root.find(stub('card-stub'))
  }

  menu_stub_option(value) {
    return this.root.find(stub(`summary-card-menu-stub__${value}`))
  }
}

import TabReviewHistoryComponent from '@/views/deck-settings/tab-review-history/index.vue'
import { Section } from '@tests/support/vtu/section'
import { TAB_REVIEW_HISTORY } from './selectors.js'

export class TabReviewHistory extends Section {
  static map = TAB_REVIEW_HISTORY
  static component = TabReviewHistoryComponent

  get placeholder() {
    return this.el('placeholder')
  }
}

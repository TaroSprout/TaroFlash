import ReviewInboxItemComponent from '@/views/dashboard/review-inbox/item.vue'
import { Section } from '@tests/support/vtu/section'
import { REVIEW_INBOX_ITEM } from './selectors.js'

export class ReviewInboxItem extends Section {
  static map = REVIEW_INBOX_ITEM
  static component = ReviewInboxItemComponent

  get due_badge() {
    return this.el('due-badge')
  }

  get card() {
    return this.child({ name: 'Card' })
  }
}

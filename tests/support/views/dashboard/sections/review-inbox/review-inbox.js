import ReviewInboxComponent from '@/views/dashboard/review-inbox/index.vue'
import { Section } from '@tests/support/vtu/section'
import { ReviewInboxItem } from './item/item.js'
import { REVIEW_INBOX } from './selectors.js'

export class ReviewInbox extends Section {
  static map = REVIEW_INBOX
  static component = ReviewInboxComponent

  get items() {
    return ReviewInboxItem.every(this)
  }

  get item_components() {
    return this.children({ name: 'ReviewInboxItem' })
  }
}

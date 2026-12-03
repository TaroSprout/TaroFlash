import ReviewInboxSkeletonComponent from '@/views/dashboard/review-inbox/skeleton.vue'
import { Section } from '@tests/support/vtu/section'
import { REVIEW_INBOX_SKELETON } from './selectors.js'

export class ReviewInboxSkeleton extends Section {
  static map = REVIEW_INBOX_SKELETON
  static component = ReviewInboxSkeletonComponent

  get items() {
    return this.all('item')
  }

  get labels() {
    return this.all('label')
  }

  get cards() {
    return this.children({ name: 'Card' })
  }
}

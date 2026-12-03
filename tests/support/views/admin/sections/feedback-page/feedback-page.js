import FeedbackPageComponent from '@/views/admin/feedback-page/index.vue'
import { Section } from '@tests/support/vtu/section'
import { FEEDBACK_PAGE } from './selectors.js'

export class FeedbackPage extends Section {
  static map = FEEDBACK_PAGE
  static component = FeedbackPageComponent

  get empty() {
    return this.el('empty')
  }

  get list() {
    return this.el('list')
  }

  get row() {
    return this.child({ name: 'FeedbackRow' })
  }

  get rows() {
    return this.children({ name: 'FeedbackRow' })
  }
}

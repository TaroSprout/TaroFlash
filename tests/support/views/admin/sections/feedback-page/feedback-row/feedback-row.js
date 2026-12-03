import FeedbackRowComponent from '@/views/admin/feedback-page/feedback-row.vue'
import MemberPolaroidComponent from '@/components/member/member-polaroid.vue'
import { Section } from '@tests/support/vtu/section'
import { FEEDBACK_ROW } from './selectors.js'

export class FeedbackRow extends Section {
  static map = FEEDBACK_ROW
  static component = FeedbackRowComponent

  get author() {
    return this.el('author')
  }

  get vote_count() {
    return this.el('vote-count')
  }

  get published() {
    return this.el('published')
  }

  get status() {
    return this.el('status')
  }

  get member_polaroid() {
    return this.child(MemberPolaroidComponent)
  }
}

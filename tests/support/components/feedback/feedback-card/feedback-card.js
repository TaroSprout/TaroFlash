import FeedbackCardComponent from '@/components/feedback/feedback-card.vue'
import MemberPolaroid from '@/components/member/member-polaroid.vue'
import UiBurst from '@/components/ui-kit/burst.vue'
import { Section } from '@tests/support/vtu/section'
import { FEEDBACK_CARD } from './selectors.js'

export class FeedbackCard extends Section {
  static map = FEEDBACK_CARD
  static component = FeedbackCardComponent

  get content() {
    return this.el('content')
  }

  get body() {
    return this.el('content').find('p:nth-of-type(2)')
  }

  get heading() {
    return this.el('heading')
  }

  get author() {
    return this.el('author')
  }

  get vote_wrap() {
    return this.el('vote-wrap')
  }

  get vote() {
    return this.el('vote')
  }

  get vote_count() {
    return this.el('vote-count')
  }

  get polaroid() {
    return this.child(MemberPolaroid)
  }

  get burst() {
    return this.child(UiBurst)
  }
}

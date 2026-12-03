import StudyCardReviewLabelsComponent from '@/views/study-session/session-studying/card/study-card-review-labels.vue'
import { Section } from '@tests/support/vtu/section'
import { REVIEW_LABEL, STUDY_CARD_REVIEW_LABELS } from './selectors.js'

export class ReviewLabel extends Section {
  static map = REVIEW_LABEL

  get projected_review() {
    return this.root.find('p')
  }
}

export class StudyCardReviewLabels extends Section {
  static map = STUDY_CARD_REVIEW_LABELS
  static component = StudyCardReviewLabelsComponent

  label(side) {
    return new ReviewLabel(this, { block: `review-label--${side}` })
  }

  get fail() {
    return this.label('fail')
  }

  get pass() {
    return this.label('pass')
  }
}

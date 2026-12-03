import StudyCardComponent from '@/views/study-session/session-studying/card/study-card.vue'
import { Section } from '@tests/support/vtu/section'
import { mountComponent } from '@tests/support/vtu/mount'
import { StudyCardReviewLabels } from '../study-card-review-labels/study-card-review-labels.js'
import { STUDY_CARD } from './selectors.js'

export class StudyCard extends Section {
  static map = STUDY_CARD
  static component = StudyCardComponent

  static hosted(Host, options) {
    const host = mountComponent(Host, options)
    const found = host.findComponent(this.component)
    const section = new this(found)
    section.wrapper = found
    section.host = host

    return section
  }

  unmount() {
    if (this.host) return this.host.unmount()

    super.unmount()
  }

  get card() {
    return this.root
  }

  get card_component() {
    return this.child({ name: 'Card' })
  }

  get review_labels() {
    return new StudyCardReviewLabels(this)
  }

  get fail_label() {
    return this.review_labels.fail.root
  }

  get pass_label() {
    return this.review_labels.pass.root
  }

  get fail_projected_review() {
    return this.review_labels.fail.projected_review
  }

  get pass_projected_review() {
    return this.review_labels.pass.projected_review
  }
}

import TabReviewPacingComponent from '@/views/deck-settings/tab-review-pacing/index.vue'
import { Section } from '@tests/support/vtu/section'
import GeneralSectionComponent from '@/views/deck-settings/tab-review-pacing/general-section.vue'
import { TAB_REVIEW_PACING } from './selectors.js'

export class TabReviewPacing extends Section {
  static map = TAB_REVIEW_PACING
  static component = TabReviewPacingComponent

  get general_section() {
    return this.child(GeneralSectionComponent)
  }
}

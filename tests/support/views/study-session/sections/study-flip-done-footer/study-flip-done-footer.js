import StudyFlipDoneFooterComponent from '@/views/study-session/study-flip-done-footer.vue'
import { Section } from '@tests/support/vtu/section'
import { STUDY_FLIP_DONE_FOOTER } from './selectors.js'

export class StudyFlipDoneFooter extends Section {
  static map = STUDY_FLIP_DONE_FOOTER
  static component = StudyFlipDoneFooterComponent

  get flip() {
    return this.el('flip')
  }

  get done() {
    return this.el('done')
  }
}

import StudyCardEditComponent from '@/views/study-session/session-studying/card/study-card-edit.vue'
import { Section } from '@tests/support/vtu/section'
import { STUDY_CARD_EDIT } from './selectors.js'

export class StudyCardEdit extends Section {
  static map = STUDY_CARD_EDIT
  static component = StudyCardEditComponent

  get input() {
    return this.el('input')
  }

  get face_editor() {
    return this.child({ name: 'FaceEditor' })
  }
}

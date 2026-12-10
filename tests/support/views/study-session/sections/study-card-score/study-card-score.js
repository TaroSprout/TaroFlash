import StudyCardScoreComponent from '@/views/study-session/session-studying/study-card-score.vue'
import { FortuneMark } from '@/components/items'
import { Section } from '@tests/support/vtu/section'
import { STUDY_CARD_SCORE } from './selectors.js'

export class StudyCardScore extends Section {
  static map = STUDY_CARD_SCORE
  static component = StudyCardScoreComponent

  get points() {
    return this.el('points')
  }

  get fortune() {
    return this.child(FortuneMark)
  }

  get sr() {
    return this.el('sr')
  }

  get visible() {
    return this.root.isVisible()
  }
}

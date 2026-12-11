import ScoreTallyComponent from '@/views/study-session/session-score/score-tally.vue'
import { FortuneMark } from '@/components/items'
import { Section } from '@tests/support/vtu/section'
import { SCORE_TALLY } from './selectors.js'

export class ScoreTally extends Section {
  static map = SCORE_TALLY
  static component = ScoreTallyComponent

  get points() {
    return this.el('points')
  }

  get times() {
    return this.el('times')
  }

  get times_sr() {
    return this.el('times-sr')
  }

  get fortune() {
    return this.child(FortuneMark)
  }
}

import PayoutScoreComponent from '@/views/study-session/session-payout/payout-score.vue'
import { Section } from '@tests/support/vtu/section'
import { ScoreTally } from '../../session-score/score-tally/score-tally.js'
import { ScoreTrack } from '../../session-score/score-track/score-track.js'
import { PAYOUT_SCORE } from './selectors.js'

export class PayoutScore extends Section {
  static map = PAYOUT_SCORE
  static component = PayoutScoreComponent

  get score() {
    return this.el('score')
  }

  get tally() {
    return new ScoreTally(() => this.score)
  }

  get track() {
    return new ScoreTrack(() => this.score)
  }
}

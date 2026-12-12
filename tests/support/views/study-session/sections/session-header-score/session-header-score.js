import SessionHeaderScoreComponent from '@/views/study-session/session-header-score.vue'
import { Section } from '@tests/support/vtu/section'
import { ScoreTally } from '../session-score/score-tally/score-tally.js'
import { ScoreTrack } from '../session-score/score-track/score-track.js'
import { SESSION_HEADER_SCORE } from './selectors.js'

export class SessionHeaderScore extends Section {
  static map = SESSION_HEADER_SCORE
  static component = SessionHeaderScoreComponent

  get tally() {
    return new ScoreTally(this)
  }

  get points() {
    return this.tally.points
  }

  get times() {
    return this.tally.times
  }

  get times_sr() {
    return this.tally.times_sr
  }

  get fortune() {
    return this.tally.fortune
  }

  get target() {
    return this.el('target')
  }

  get track() {
    return new ScoreTrack(this).bar
  }

  get fill() {
    return new ScoreTrack(this).fill
  }

  get target_label() {
    return this.el('target-label')
  }

  get target_icon() {
    return this.el('target-icon')
  }

  get burst() {
    return this.el('burst')
  }
}

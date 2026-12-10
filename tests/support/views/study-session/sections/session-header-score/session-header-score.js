import SessionHeaderScoreComponent from '@/views/study-session/session-header-score.vue'
import { FortuneMark } from '@/components/items'
import { Section } from '@tests/support/vtu/section'
import { SESSION_HEADER_SCORE } from './selectors.js'

export class SessionHeaderScore extends Section {
  static map = SESSION_HEADER_SCORE
  static component = SessionHeaderScoreComponent

  get tally() {
    return this.el('tally')
  }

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

  get target() {
    return this.el('target')
  }

  get track() {
    return this.el('track')
  }

  get fill() {
    return this.el('fill')
  }

  get target_label() {
    return this.el('target-label')
  }
}

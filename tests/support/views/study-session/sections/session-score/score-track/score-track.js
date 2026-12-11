import ScoreTrackComponent from '@/views/study-session/session-score/score-track.vue'
import { Section } from '@tests/support/vtu/section'
import { SCORE_TRACK } from './selectors.js'

export class ScoreTrack extends Section {
  static map = SCORE_TRACK
  static component = ScoreTrackComponent

  get bar() {
    return this.el('bar')
  }

  get fill() {
    return this.el('fill')
  }

  get stripes() {
    return this.el('stripes')
  }

  get fills() {
    return this.all('fill')
  }

  get marks() {
    return this.all('mark')
  }

  get labels() {
    return this.all('label')
  }

  fill_of(tone) {
    return this.fills.find((fill) => fill.attributes('data-tone') === tone)
  }
}

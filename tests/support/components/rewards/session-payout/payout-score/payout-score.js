import PayoutScoreComponent from '@/components/rewards/session-payout/payout-score.vue'
import { Section } from '@tests/support/vtu/section'
import { Button } from '@tests/support/components/ui-kit/button/button.js'
import { PAYOUT_SCORE } from './selectors.js'

class StatsButton extends Button {
  static map = { ...Button.map, rootless: true }
}

export class PayoutScore extends Section {
  static map = PAYOUT_SCORE
  static component = PayoutScoreComponent

  get score() {
    return this.el('score')
  }

  get score_heading() {
    return this.el('score-heading')
  }

  get passed() {
    return this.el('passed')
  }

  get score_dock() {
    return this.el('score-dock')
  }

  get stats_button() {
    return this.el('stats-button')
  }

  get stats_label() {
    return this.el('stats-label')
  }

  get stats_chevron() {
    return new StatsButton(() => this.stats_button).icon_right
  }

  get bar() {
    return this.el('bar')
  }

  get legend() {
    return this.el('legend')
  }

  get stats_legend() {
    return new PayoutScore(() => this.stats_button).legend
  }

  bar_segment(key) {
    return this.keyed('bar-', key)
  }

  legend_count(key) {
    return this.keyed('legend-', `${key}-count`)
  }

  get payout_score() {
    return this.child(PayoutScoreComponent)
  }
}

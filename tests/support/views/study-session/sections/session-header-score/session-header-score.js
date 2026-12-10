import SessionHeaderScoreComponent from '@/views/study-session/session-header-score.vue'
import { FortuneMark } from '@/components/items'
import { Section } from '@tests/support/vtu/section'
import { PowerupCard } from '@tests/support/components/items/powerup-card/powerup-card.js'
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

  get loadout() {
    return this.el('loadout')
  }

  get loadout_cards() {
    return this.all('loadout-card')
  }

  get loadout_floaters() {
    return this.all('loadout-floater')
  }

  loadout_floater_mark(index) {
    return this.loadout_floaters[index].findComponent(FortuneMark)
  }

  loadout_card(index) {
    return new PowerupCard(() => this.loadout_cards[index])
  }
}

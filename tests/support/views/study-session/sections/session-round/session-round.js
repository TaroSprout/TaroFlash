import SessionRoundComponent from '@/views/study-session/session-round/index.vue'
import RoundSlotsComponent from '@/views/study-session/session-round/round-slots.vue'
import { Section } from '@tests/support/vtu/section'
import { ROUND_CARD, ROUND_SLOTS, SESSION_ROUND } from './selectors.js'

export class RoundCard extends Section {
  static map = ROUND_CARD

  get numeral() {
    return this.el('numeral')
  }

  get name() {
    return this.el('name')
  }
}

export class RoundSlots extends Section {
  static map = ROUND_SLOTS
  static component = RoundSlotsComponent

  get slots() {
    return this.all('slot')
  }
}

export class SessionRound extends Section {
  static map = SESSION_ROUND
  static component = SessionRoundComponent

  get card() {
    return new RoundCard(this)
  }

  get target() {
    return this.el('target')
  }

  get target_label() {
    return this.el('target-label')
  }

  get target_value() {
    return this.el('target-value')
  }
}

import SessionRoundComponent from '@/views/study-session/session-round/index.vue'
import { Section } from '@tests/support/vtu/section'
import { SessionHand } from '../session-hand/session-hand.js'
import { ROUND_CARD, ROUND_LINE, SESSION_ROUND } from './selectors.js'

export class RoundCard extends Section {
  static map = ROUND_CARD

  get face() {
    return this.root.attributes('data-face')
  }

  get tilt() {
    return this.root.element.style.rotate
  }

  get front() {
    return this.el('front')
  }

  get back() {
    return this.el('back')
  }

  get tab() {
    return this.el('tab')
  }

  get numeral() {
    return this.el('numeral')
  }

  get name() {
    return this.el('name')
  }

  get check() {
    return this.el('check')
  }
}

export class RoundLine extends Section {
  static map = ROUND_LINE

  get label() {
    return this.el('label')
  }

  get value() {
    return this.el('value')
  }

  get lock() {
    return this.el('lock')
  }
}

export class SessionRound extends Section {
  static map = SESSION_ROUND
  static component = SessionRoundComponent

  get path_layer() {
    return this.el('path-layer')
  }

  get path() {
    return this.el('path')
  }

  get stops() {
    return this.all('stop')
  }

  get stop_kinds() {
    return this.stops.map((stop) => stop.attributes('data-kind'))
  }

  lift(index) {
    return this.all('lift')[index]
  }

  fly(index) {
    return this.all('fly')[index]
  }

  card(index) {
    return new RoundCard(this, { index })
  }

  get line() {
    return this.el('line')
  }

  get line_layer() {
    return this.el('line-layer')
  }

  get line_content() {
    return new RoundLine(this)
  }

  get hand() {
    return new SessionHand(this)
  }
}

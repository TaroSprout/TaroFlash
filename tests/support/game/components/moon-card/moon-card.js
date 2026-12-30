import MoonCardComponent from '@/game/components/moon-card/index.vue'
import { Section } from '@tests/support/vtu/section'
import { MOON_CARD } from './selectors.js'

class MoonPhase extends Section {
  static map = MOON_CARD
  static rootless = true

  get disc() {
    return this.el('disc')
  }

  get shapes() {
    return this.root.findAll('circle, path')
  }
}

export class MoonCard extends Section {
  static map = MOON_CARD
  static component = MoonCardComponent

  get layers() {
    return this.el('face').findAll(':scope > *')
  }

  get back() {
    return this.el('back')
  }

  get ring_line() {
    return this.el('ring-line')
  }

  get front() {
    return this.el('front')
  }

  get phases() {
    return this.each('phase', MoonPhase)
  }

  get name() {
    return this.el('name')
  }
}

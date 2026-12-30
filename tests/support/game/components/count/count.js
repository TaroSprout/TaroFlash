import CountComponent from '@/game/components/count/index.vue'
import { Section } from '@tests/support/vtu/section'
import { COUNT } from './selectors.js'

export class Count extends Section {
  static map = COUNT
  static component = CountComponent

  get number() {
    return this.el('number')
  }

  get icon() {
    return this.el('icon')
  }

  get drawing() {
    return this.root.find('img')
  }
}

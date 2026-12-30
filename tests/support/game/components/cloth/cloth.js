import ClothComponent from '@/game/components/cloth/index.vue'
import { Section } from '@tests/support/vtu/section'
import { CLOTH } from './selectors.js'

export class Cloth extends Section {
  static map = CLOTH
  static component = ClothComponent

  get images() {
    return this.root.findAll('img')
  }

  get far_corner() {
    return this.keyed('', 'far-corner')
  }

  get candlelight() {
    return this.keyed('', 'candlelight')
  }

  get pattern() {
    return this.keyed('', 'pattern')
  }
}

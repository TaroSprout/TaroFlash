import MinorArcanaCardComponent from '@/game/components/minor-arcana-card/index.vue'
import { Section } from '@tests/support/vtu/section'
import { MINOR_ARCANA_CARD } from './selectors.js'

export class MinorArcanaCard extends Section {
  static map = MINOR_ARCANA_CARD
  static component = MinorArcanaCardComponent

  get art() {
    return this.all('art')
  }

  get name() {
    return this.el('name')
  }
}

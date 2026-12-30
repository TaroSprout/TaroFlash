import AnimalCardComponent from '@/game/components/animal-card/index.vue'
import { Section } from '@tests/support/vtu/section'
import { ANIMAL_CARD } from './selectors.js'

export class AnimalCard extends Section {
  static map = ANIMAL_CARD
  static component = AnimalCardComponent

  get frame() {
    return this.el('frame')
  }

  get drawing() {
    return this.el('drawing')
  }

  get drawing_inverted() {
    return this.el('drawing-inverted')
  }

  get name() {
    return this.el('name')
  }
}

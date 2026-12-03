import DeckAsideComponent from '@/views/deck-settings/deck-aside.vue'
import { Section } from '@tests/support/vtu/section'
import { DECK_ASIDE } from './selectors.js'

export class DeckAside extends Section {
  static map = DECK_ASIDE
  static component = DeckAsideComponent

  get inputs() {
    return this.el('inputs')
  }
}

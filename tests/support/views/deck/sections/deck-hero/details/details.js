import DetailsComponent from '@/views/deck/deck-hero/details.vue'
import { Section } from '@tests/support/vtu/section'
import { DECK_HERO_DETAILS } from './selectors.js'

export class DeckHeroDetails extends Section {
  static map = DECK_HERO_DETAILS
  static component = DetailsComponent

  get description() {
    return this.el('description')
  }
}

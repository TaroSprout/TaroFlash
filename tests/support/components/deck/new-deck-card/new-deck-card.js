import NewDeckCardComponent from '@/components/deck/new-deck-card.vue'
import Card from '@/components/card/index.vue'
import { Section } from '@tests/support/vtu/section'
import { NEW_DECK_CARD } from './selectors.js'

export class NewDeckCard extends Section {
  static map = NEW_DECK_CARD
  static component = NewDeckCardComponent

  get outline() {
    return this.el('outline')
  }

  get card() {
    return this.child(Card)
  }
}

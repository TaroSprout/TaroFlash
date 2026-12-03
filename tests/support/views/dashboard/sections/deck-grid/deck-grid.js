import DeckGridComponent from '@/views/dashboard/deck-grid/index.vue'
import { TransitionGroup } from 'vue'
import { Section } from '@tests/support/vtu/section'
import { NewDeckCard } from '@tests/support/components/deck/new-deck-card/new-deck-card.js'
import { DashboardElements } from '../../dashboard-elements.js'
import { DECK_GRID } from './selectors.js'

export class DeckGrid extends Section {
  static map = DECK_GRID
  static component = DeckGridComponent

  get decks() {
    return new DashboardElements(this).decks
  }

  get item() {
    return this.el('item')
  }

  get grid_cells() {
    return [
      ...this.decks.element.querySelectorAll(
        '[data-testid="deck-grid__item"], [data-testid="new-deck-card"]'
      )
    ]
  }

  get new_deck_card() {
    return new NewDeckCard(this).root
  }

  get deck_item() {
    return this.child({ name: 'DeckGridItem' })
  }

  get deck_items() {
    return this.children({ name: 'DeckGridItem' })
  }

  get transition_group() {
    return this.child(TransitionGroup)
  }
}

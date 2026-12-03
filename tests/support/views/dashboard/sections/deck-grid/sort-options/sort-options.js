import DeckGridSortOptionsComponent from '@/views/dashboard/deck-grid/sort-options.vue'
import { Section } from '@tests/support/vtu/section'
import { DECK_GRID_SORT_OPTIONS } from './selectors.js'

export class DeckGridSortOptions extends Section {
  static map = DECK_GRID_SORT_OPTIONS
  static component = DeckGridSortOptionsComponent

  option(key) {
    return this.keyed('', key)
  }

  get options() {
    return this.root.findAll(`[data-testid^="${this.keyed_testid('', '')}"]`)
  }
}

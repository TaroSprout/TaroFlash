import DeckGridItemComponent from '@/views/dashboard/deck-grid/item.vue'
import { Section } from '@tests/support/vtu/section'
import { DeckThumbnail } from '@tests/support/components/deck/deck-thumbnail/deck-thumbnail.js'
import { DashboardElements } from '../../../dashboard-elements.js'
import { DECK_GRID_ITEM } from './selectors.js'

export class DeckGridItem extends Section {
  static map = DECK_GRID_ITEM
  static component = DeckGridItemComponent

  get thumbnail() {
    return new DeckThumbnail(this).root
  }

  get thumbnail_component() {
    return this.child({ name: 'DeckThumbnail' })
  }

  get delete_button() {
    return this.child({ name: 'DeckGridDeleteButton' })
  }

  get options_button() {
    return new DashboardElements(this).deck_options_button
  }

  get pending() {
    return this.el('pending')
  }
}

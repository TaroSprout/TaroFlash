import DeckGridDeleteButtonComponent from '@/views/dashboard/deck-grid/delete-button.vue'
import { Section } from '@tests/support/vtu/section'
import { DECK_GRID_DELETE_BUTTON } from './selectors.js'

export class DeckGridDeleteButton extends Section {
  static map = DECK_GRID_DELETE_BUTTON
  static component = DeckGridDeleteButtonComponent

  get button() {
    return this.el('deck-delete-button')
  }

  get loading_dots() {
    return this.root.find('[data-testid="ui-kit-icon"][alt="loading-dots"]')
  }
}

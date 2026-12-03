import DeckViewComponent from '@/views/deck/deck-view.vue'
import { View } from '@tests/support/vtu/view'
import { DECK_VIEW } from './selectors.js'

export class DeckView extends View {
  static map = DECK_VIEW
  static component = DeckViewComponent

  get main() {
    return this.el('main')
  }

  get empty() {
    return this.el('empty')
  }
}

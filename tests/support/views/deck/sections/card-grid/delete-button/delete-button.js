import CardGridDeleteButtonComponent from '@/views/deck/card-grid/delete-button.vue'
import UiButton from '@/components/ui-kit/button/index.vue'
import { Section } from '@tests/support/vtu/section'
import { CARD_GRID_DELETE_BUTTON } from './selectors.js'

export class CardGridDeleteButton extends Section {
  static map = CARD_GRID_DELETE_BUTTON
  static component = CardGridDeleteButtonComponent

  get button() {
    return this.el('delete-button')
  }

  get ui_button() {
    return this.child(UiButton)
  }
}

import DeckSaveButtonComponent from '@/views/deck-settings/deck-save-button.vue'
import { Section } from '@tests/support/vtu/section'
import { DECK_SAVE_BUTTON } from './selectors.js'

export class DeckSaveButton extends Section {
  static map = DECK_SAVE_BUTTON
  static component = DeckSaveButtonComponent

  get reset_button() {
    return this.el('reset-button')
  }

  get save_button() {
    return this.el('save-button')
  }
}

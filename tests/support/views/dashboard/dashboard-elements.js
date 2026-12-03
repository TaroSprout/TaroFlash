import { Section } from '@tests/support/vtu/section'
import { DASHBOARD } from './selectors.js'

export class DashboardElements extends Section {
  static map = DASHBOARD
  static rootless = true

  get decks() {
    return this.el('decks')
  }

  get deck_delete_button() {
    return this.el('deck-delete-button')
  }

  get deck_options_button() {
    return this.el('deck-options-button')
  }
}

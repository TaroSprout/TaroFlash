import TabDetailsComponent from '@/views/deck-settings/tab-details/index.vue'
import { Section } from '@tests/support/vtu/section'
import { DeckSaveButton } from '../deck-save-button/deck-save-button.js'
import { TAB_DETAILS } from './selectors.js'

export class TabDetails extends Section {
  static map = TAB_DETAILS
  static component = TabDetailsComponent

  get inputs() {
    return this.el('inputs')
  }

  get save_button() {
    return new DeckSaveButton(this).save_button
  }
}

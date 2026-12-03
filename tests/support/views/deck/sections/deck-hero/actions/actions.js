import ActionsComponent from '@/views/deck/deck-hero/actions.vue'
import UiButton from '@/components/ui-kit/button/index.vue'
import { Section } from '@tests/support/vtu/section'
import { DECK_HERO_ACTIONS } from './selectors.js'

export class DeckHeroActions extends Section {
  static map = DECK_HERO_ACTIONS
  static component = ActionsComponent

  get edit_key() {
    return this.el('edit-key')
  }

  get edit_key_button() {
    return this.edit_key.findComponent(UiButton)
  }

  get edit_button() {
    return this.el('edit-button')
  }
}

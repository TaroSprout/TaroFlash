import CardGridEmptyComponent from '@/views/deck/card-grid/empty-state.vue'
import { Section } from '@tests/support/vtu/section'
import { CARD_GRID_EMPTY } from './selectors.js'

export class CardGridEmpty extends Section {
  static map = CARD_GRID_EMPTY
  static component = CardGridEmptyComponent

  get overlay() {
    return this.el('overlay')
  }

  get content() {
    return this.el('content')
  }

  get message() {
    return this.el('message')
  }

  get create_button() {
    return this.el('create-button')
  }

  get dropdown_button() {
    return this.child({ name: 'UiDropdownButton' })
  }
}

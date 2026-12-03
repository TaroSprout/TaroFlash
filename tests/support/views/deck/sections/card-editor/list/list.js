import ListComponent from '@/views/deck/card-editor/list.vue'
import { Section } from '@tests/support/vtu/section'
import { CARD_LIST } from './selectors.js'

export class CardList extends Section {
  static map = CARD_LIST
  static component = ListComponent

  get viewport() {
    return this.el('viewport')
  }

  get rows() {
    return this.all('row')
  }

  get loading() {
    return this.el('loading')
  }

  get list_items() {
    return this.children({ name: 'ListItem' })
  }
}

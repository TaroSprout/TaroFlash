import ListItemOptionsComponent from '@/views/deck/card-editor/list-item-options.vue'
import { Section } from '@tests/support/vtu/section'
import { LIST_ITEM_OPTIONS } from './selectors.js'

export class ListItemOptions extends Section {
  static map = LIST_ITEM_OPTIONS
  static component = ListItemOptionsComponent

  get buttons() {
    return this.root.findAll('button')
  }
}

import ListItemComponent from '@/views/deck/card-editor/list-item.vue'
import ListItemOptionsComponent from '@/views/deck/card-editor/list-item-options.vue'
import { Section } from '@tests/support/vtu/section'
import { LIST_ITEM } from './selectors.js'

export class ListItem extends Section {
  static map = LIST_ITEM
  static component = ListItemComponent

  get reorder() {
    return this.el('reorder')
  }

  get add_above() {
    return this.el('add-above')
  }

  get add_below() {
    return this.el('add-below')
  }

  get options() {
    return this.child(ListItemOptionsComponent)
  }

  get radio() {
    return this.child({ name: 'UiRadio' })
  }
}

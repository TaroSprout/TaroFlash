import GridItemComponent from '@/views/deck/card-grid/grid-item.vue'
import UiDropdownButton from '@/components/ui-kit/dropdown-button/index.vue'
import { Section } from '@tests/support/vtu/section'
import { CardGridDeleteButton } from '../delete-button/delete-button.js'
import { GRID_ITEM } from './selectors.js'

export class GridItem extends Section {
  static map = GRID_ITEM
  static component = GridItemComponent

  get delete_button() {
    return new CardGridDeleteButton(this).button
  }

  get menu() {
    return this.child(UiDropdownButton)
  }
}

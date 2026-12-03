import AddCardControlComponent from '@/views/reader/term-popover/add-card-control.vue'
import UiDropdownButton from '@/components/ui-kit/dropdown-button/index.vue'
import { Section } from '@tests/support/vtu/section'
import { ADD_CARD_CONTROL } from './selectors.js'

export class AddCardControl extends Section {
  static map = ADD_CARD_CONTROL
  static component = AddCardControlComponent

  get dropdown() {
    return this.child(UiDropdownButton)
  }
}

import UiSelectMenu from '@/components/ui-kit/select-menu.vue'
import UiDropdownButton from '@/components/ui-kit/dropdown-button/index.vue'
import { Section } from '@tests/support/vtu/section'
import { SELECT_MENU } from './selectors.js'

export class SelectMenu extends Section {
  static map = SELECT_MENU
  static component = UiSelectMenu

  get label() {
    return this.el('label')
  }

  get dropdown() {
    return this.child(UiDropdownButton)
  }
}

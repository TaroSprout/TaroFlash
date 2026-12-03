import EditorHeaderComponent from '@/views/deck/mobile-editor/editor-header.vue'
import UiDropdownButton from '@/components/ui-kit/dropdown-button/index.vue'
import { Section } from '@tests/support/vtu/section'
import { MOBILE_CARD_EDITOR_HEADER } from './selectors.js'

export class MobileCardEditorHeader extends Section {
  static map = MOBILE_CARD_EDITOR_HEADER
  static component = EditorHeaderComponent

  get saving() {
    return this.el('saving')
  }

  get menu() {
    return this.el('menu')
  }

  get menu_dropdown() {
    return this.child(UiDropdownButton)
  }
}

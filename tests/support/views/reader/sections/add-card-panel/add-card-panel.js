import AddCardPanelComponent from '@/views/reader/term-popover/add-card-panel.vue'
import CardFaceFieldComponent from '@/views/reader/term-popover/card-face-field.vue'
import UiDropdownButton from '@/components/ui-kit/dropdown-button/index.vue'
import { Section } from '@tests/support/vtu/section'
import { ADD_CARD_PANEL } from './selectors.js'

export class AddCardPanel extends Section {
  static map = ADD_CARD_PANEL
  static component = AddCardPanelComponent

  get actions_row() {
    return this.el('actions-row')
  }

  get back() {
    return this.el('back')
  }

  get preview() {
    return this.el('preview')
  }

  get actions() {
    return this.el('actions')
  }

  get action_buttons() {
    return this.actions.findAll('button')
  }

  get flip_button() {
    return this.el('flip-button')
  }

  get dropdown() {
    return this.child(UiDropdownButton)
  }

  get face_field() {
    return this.child(CardFaceFieldComponent)
  }

  get face_fields() {
    return this.children(CardFaceFieldComponent)
  }
}

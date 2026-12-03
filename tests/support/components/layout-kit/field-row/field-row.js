import FieldRowComponent from '@/components/layout-kit/field-row.vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import { Section } from '@tests/support/vtu/section'
import { FIELD_ROW } from './selectors.js'

export class FieldRow extends Section {
  static map = FIELD_ROW
  static component = FieldRowComponent

  get label() {
    return this.el('label')
  }

  get icon() {
    return this.el('icon')
  }

  get label_icon() {
    return this.label.find(`[data-testid="${this.testid('icon')}"]`)
  }

  get icon_component() {
    return this.child(UiIcon)
  }

  get control() {
    return this.el('control')
  }
}

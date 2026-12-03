import FieldRowComponent from '@/views/deck-settings/tab-review-pacing/field-row.vue'
import { Section } from '@tests/support/vtu/section'
import UiTooltip from '@/components/ui-kit/tooltip.vue'
import { PACING_FIELD_ROW } from './selectors.js'

export class FieldRow extends Section {
  static map = PACING_FIELD_ROW
  static component = FieldRowComponent

  get label() {
    return this.el('label')
  }

  get reset() {
    return this.el('reset')
  }

  get tooltip() {
    return this.child(UiTooltip)
  }
}

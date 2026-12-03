import AlignPickerComponent from '@/views/deck-settings/tab-design/card-designer/align-picker.vue'
import { Section } from '@tests/support/vtu/section'
import { ALIGN_PICKER } from './selectors.js'

export class AlignPicker extends Section {
  static map = ALIGN_PICKER
  static component = AlignPickerComponent

  cell(key) {
    return this.keyed('cell-', key)
  }

  get cells() {
    return this.root.findAll(`[data-testid^="${this.keyed_testid('cell-', '')}"]`)
  }
}

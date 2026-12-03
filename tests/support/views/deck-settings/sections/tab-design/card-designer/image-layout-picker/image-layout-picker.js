import ImageLayoutPickerComponent from '@/views/deck-settings/tab-design/card-designer/image-layout-picker.vue'
import { Section } from '@tests/support/vtu/section'
import { LayoutSkeleton } from '../layout-skeleton/layout-skeleton.js'
import { IMAGE_LAYOUT_PICKER } from './selectors.js'

export class ImageLayoutPicker extends Section {
  static map = IMAGE_LAYOUT_PICKER
  static component = ImageLayoutPickerComponent

  get label() {
    return this.el('label')
  }

  option(key) {
    return this.keyed('option-', key)
  }

  get options() {
    return this.root.findAll(`[data-testid^="${this.keyed_testid('option-', '')}"]`)
  }

  get skeletons() {
    return LayoutSkeleton.every(this).map((skeleton) => skeleton.root)
  }
}

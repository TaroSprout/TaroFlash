import CardDesignerComponent from '@/views/deck-settings/tab-design/card-designer/index.vue'
import { Section } from '@tests/support/vtu/section'
import { ImageLayoutPicker } from './image-layout-picker/image-layout-picker.js'
import { CARD_DESIGNER } from './selectors.js'

export class CardDesigner extends Section {
  static map = CARD_DESIGNER
  static component = CardDesignerComponent

  get text_size_label() {
    return this.el('text-size-label')
  }

  get text_size_spinbox() {
    return this.el('text-size-spinbox')
  }

  get alignment_label() {
    return this.el('alignment-label')
  }

  get image_layout_label() {
    return this.el('image-layout-label')
  }

  get spinbox() {
    return this.child({ name: 'UiSpinbox' })
  }

  get image_layout_picker() {
    return new ImageLayoutPicker(this)
  }
}

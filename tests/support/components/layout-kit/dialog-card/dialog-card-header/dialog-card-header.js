import DialogCardHeaderComponent from '@/components/layout-kit/dialog-card/dialog-card-header.vue'
import { Section } from '@tests/support/vtu/section'
import { DIALOG_CARD_HEADER } from './selectors.js'

export class DialogCardHeader extends Section {
  static map = DIALOG_CARD_HEADER
  static component = DialogCardHeaderComponent

  get start() {
    return this.el('start')
  }

  get title() {
    return this.el('title')
  }

  get end() {
    return this.el('end')
  }

  get after() {
    return this.el('after')
  }
}

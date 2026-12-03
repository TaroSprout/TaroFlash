import DialogCardToolbarComponent from '@/components/layout-kit/dialog-card/dialog-card-toolbar.vue'
import { Section } from '@tests/support/vtu/section'
import { DIALOG_CARD_TOOLBAR } from './selectors.js'

export class DialogCardToolbar extends Section {
  static map = DIALOG_CARD_TOOLBAR
  static component = DialogCardToolbarComponent

  get toolbar() {
    return this.el('toolbar')
  }
}

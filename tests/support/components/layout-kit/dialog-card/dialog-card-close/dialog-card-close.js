import DialogCardCloseComponent from '@/components/layout-kit/dialog-card/dialog-card-close.vue'
import UiButton from '@/components/ui-kit/button/index.vue'
import { Section } from '@tests/support/vtu/section'
import { DIALOG_CARD_CLOSE } from './selectors.js'

export class DialogCardClose extends Section {
  static map = DIALOG_CARD_CLOSE
  static component = DialogCardCloseComponent

  get close() {
    return this.el('close')
  }

  get button() {
    return this.child(UiButton)
  }
}

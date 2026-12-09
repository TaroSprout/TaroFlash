import DialogCardHeaderComponent from '@/components/layout-kit/dialog-card/dialog-card-header.vue'
import { Section } from '@tests/support/vtu/section'
import { DialogCardClose } from '../dialog-card-close/dialog-card-close.js'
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

  get lane() {
    return this.el('lane')
  }

  get close() {
    return new DialogCardClose(this).close
  }

  get start_close() {
    return new DialogCardClose(() => this.start).close
  }
}

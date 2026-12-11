import DialogCardComponent from '@/components/layout-kit/dialog-card/index.vue'
import { Section } from '@tests/support/vtu/section'
import { DialogCardBody } from './dialog-card-body/dialog-card-body.js'
import { DialogCardHeader } from './dialog-card-header/dialog-card-header.js'
import { DIALOG_CARD } from './selectors.js'

export class DialogCard extends Section {
  static map = DIALOG_CARD
  static component = DialogCardComponent

  get content() {
    return this.el('content')
  }

  get close() {
    return this.el('close')
  }

  get closes() {
    return this.all('close')
  }

  get toolbar() {
    return this.el('toolbar')
  }

  get corner() {
    return this.el('corner')
  }

  get header() {
    return new DialogCardHeader(this)
  }

  get body() {
    return new DialogCardBody(this)
  }
}

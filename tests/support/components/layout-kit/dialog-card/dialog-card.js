import DialogCardComponent from '@/components/layout-kit/dialog-card/index.vue'
import { Section } from '@tests/support/vtu/section'
import { mountComponent } from '@tests/support/vtu/mount'
import { DialogCardBody } from './dialog-card-body/dialog-card-body.js'
import { DialogCardHeader } from './dialog-card-header/dialog-card-header.js'
import { DIALOG_CARD } from './selectors.js'

export class DialogCard extends Section {
  static map = DIALOG_CARD
  static component = DialogCardComponent

  static mount_within(Host, options) {
    const wrapper = mountComponent(Host, options)
    const section = new this(wrapper)
    section.wrapper = wrapper

    return section
  }

  reblocked(block) {
    return new DialogCard(this.scope, { block })
  }

  get content() {
    return this.el('content')
  }

  get close() {
    return this.el('close')
  }

  get toolbar() {
    return this.el('toolbar')
  }

  get header() {
    return new DialogCardHeader(this)
  }

  get body() {
    return new DialogCardBody(this)
  }
}

import ChangeCardModalComponent from '@/views/settings/tab-subscription/change-cc-modal.vue'
import { Section } from '@tests/support/vtu/section'
import { DialogCard } from '@tests/support/components/layout-kit/dialog-card/dialog-card.js'
import { DialogCardHeader } from '@tests/support/components/layout-kit/dialog-card/dialog-card-header/dialog-card-header.js'
import { CHANGE_CARD_MODAL } from './selectors.js'

class ChangeCardToolbar extends Section {
  static map = CHANGE_CARD_MODAL

  get submit() {
    return this.el('submit')
  }
}

export class ChangeCardModal extends Section {
  static map = CHANGE_CARD_MODAL
  static component = ChangeCardModalComponent

  button_by_testid(id) {
    return this.root
      .findAllComponents({ name: 'UiButton' })
      .find((button) => button.attributes('data-testid') === id)
  }

  get header() {
    return new DialogCardHeader(this)
  }

  get toolbar() {
    return new DialogCard(this, { rootless: true }).toolbar
  }

  get toolbar_section() {
    return new ChangeCardToolbar(() => this.toolbar)
  }

  get in_app() {
    return this.el('in-app')
  }

  get loading() {
    return this.el('loading')
  }

  get error() {
    return this.el('error')
  }

  get payment_element() {
    return this.el('payment-element')
  }

  get submit() {
    return this.el('submit')
  }

  get submit_button() {
    return this.button_by_testid(this.testid('submit'))
  }

  get open_site_button() {
    return this.button_by_testid(this.testid('open-site'))
  }

  get close_button() {
    return this.button_by_testid(new DialogCard(this, { rootless: true }).testid('close'))
  }
}

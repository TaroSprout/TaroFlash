import UiAlert from '@/components/ui-kit/alert.vue'
import { Section } from '@tests/support/vtu/section'
import { ALERT } from './selectors.js'

export class Alert extends Section {
  static map = ALERT
  static component = UiAlert

  get body() {
    return this.el('body')
  }

  get actions() {
    return this.el('actions')
  }

  get cancel() {
    return this.el('cancel')
  }

  get confirm() {
    return this.el('confirm')
  }
}

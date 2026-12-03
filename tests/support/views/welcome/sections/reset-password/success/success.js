import ResetPasswordSuccessComponent from '@/views/welcome/reset-password/success.vue'
import { Section } from '@tests/support/vtu/section'
import { Icon } from '@tests/support/components/ui-kit/icon/icon'
import { RESET_PASSWORD_MODAL } from '../selectors.js'

export class ResetPasswordSuccess extends Section {
  static map = RESET_PASSWORD_MODAL
  static component = ResetPasswordSuccessComponent
  static rootless = true

  get success() {
    return this.el('success')
  }

  get icon() {
    return new Icon(() => this.success)
  }

  get heading() {
    return this.el('success-heading')
  }

  get message() {
    return this.el('success-message')
  }
}

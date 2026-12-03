import ForgotPasswordSuccessComponent from '@/views/welcome/forgot-password/success.vue'
import { Section } from '@tests/support/vtu/section'
import { FORGOT_PASSWORD_MODAL } from '../selectors.js'

export class ForgotPasswordSuccess extends Section {
  static map = FORGOT_PASSWORD_MODAL
  static component = ForgotPasswordSuccessComponent
  static rootless = true

  get success() {
    return this.el('success')
  }

  get close() {
    return this.el('success-close')
  }
}

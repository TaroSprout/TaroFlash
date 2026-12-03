import ForgotPasswordModalComponent from '@/views/welcome/forgot-password/index.vue'
import { Section } from '@tests/support/vtu/section'
import { ForgotPasswordForm } from './form/form.js'
import { ForgotPasswordSuccess } from './success/success.js'
import { FORGOT_PASSWORD_MODAL_CARD } from './selectors.js'

export class ForgotPasswordModal extends Section {
  static map = FORGOT_PASSWORD_MODAL_CARD
  static component = ForgotPasswordModalComponent

  get form() {
    return new ForgotPasswordForm(this)
  }

  get success() {
    return new ForgotPasswordSuccess(this)
  }
}

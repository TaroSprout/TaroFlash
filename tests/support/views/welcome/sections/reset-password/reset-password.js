import ResetPasswordModalComponent from '@/views/welcome/reset-password/index.vue'
import { Section } from '@tests/support/vtu/section'
import { DialogCardHeader } from '@tests/support/components/layout-kit/dialog-card/dialog-card-header/dialog-card-header'
import { ResetPasswordForm } from './form/form.js'
import { ResetPasswordSuccess } from './success/success.js'
import { RESET_PASSWORD_MODAL_CARD } from './selectors.js'

export class ResetPasswordModal extends Section {
  static map = RESET_PASSWORD_MODAL_CARD
  static component = ResetPasswordModalComponent

  get header() {
    return new DialogCardHeader(this)
  }

  get form() {
    return new ResetPasswordForm(this)
  }

  get success() {
    return new ResetPasswordSuccess(this)
  }
}

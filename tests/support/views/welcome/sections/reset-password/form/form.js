import ResetPasswordFormComponent from '@/views/welcome/reset-password/form.vue'
import UiButton from '@/components/ui-kit/button/index.vue'
import UiInput from '@/components/ui-kit/input.vue'
import { Section } from '@tests/support/vtu/section'
import { RESET_PASSWORD_MODAL } from '../selectors.js'

export class ResetPasswordForm extends Section {
  static map = RESET_PASSWORD_MODAL
  static component = ResetPasswordFormComponent

  get password_input() {
    return this.el('password-input')
  }

  get password_field() {
    return this.password_input.find('input')
  }

  get confirm_password_input() {
    return this.el('confirm-password-input')
  }

  get confirm_password_field() {
    return this.confirm_password_input.find('input')
  }

  get submit() {
    return this.el('submit')
  }

  get form() {
    return this.root.find('form')
  }

  get submit_inside_form() {
    return this.form.find(`[data-testid="${this.testid('submit')}"]`)
  }

  get hidden_submit() {
    return this.form.find('button[type="submit"]')
  }

  get inputs() {
    return this.children(UiInput)
  }

  get submit_button() {
    return this.child(UiButton)
  }
}

import ForgotPasswordFormComponent from '@/views/welcome/forgot-password/form.vue'
import UiButton from '@/components/ui-kit/button/index.vue'
import UiInput from '@/components/ui-kit/input.vue'
import { Section } from '@tests/support/vtu/section'
import { FORGOT_PASSWORD_MODAL } from '../selectors.js'

export class ForgotPasswordForm extends Section {
  static map = FORGOT_PASSWORD_MODAL
  static component = ForgotPasswordFormComponent

  get email_input() {
    return this.el('email-input')
  }

  get error() {
    return this.el('error')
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

  get input() {
    return this.child(UiInput)
  }

  get submit_button() {
    return this.child(UiButton)
  }
}

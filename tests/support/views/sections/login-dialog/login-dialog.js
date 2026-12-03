import LoginForm from '@/views/welcome/login/form.vue'
import UiButton from '@/components/ui-kit/button/index.vue'
import UiInput from '@/components/ui-kit/input.vue'
import { Section } from '@tests/support/vtu/section'
import { LOGIN_DIALOG } from './selectors.js'

export class LoginDialog extends Section {
  static map = LOGIN_DIALOG
  static component = LoginForm

  get google() {
    return this.el('google')
  }

  get form() {
    return this.root.find('form')
  }

  get fields() {
    return this.el('fields')
  }

  get email_field() {
    return this.el('email')
  }

  get email() {
    return this.el('email').find('input')
  }

  get password_field() {
    return this.el('password')
  }

  get password() {
    return this.el('password').find('input')
  }

  get forgot_password() {
    return this.el('forgot-password')
  }

  get footer() {
    return this.el('footer')
  }

  get error() {
    return this.el('error')
  }

  get submit() {
    return this.el('submit')
  }

  get submit_button() {
    return this.children(UiButton).find(
      (button) => button.attributes('data-testid') === this.testid('submit')
    )
  }

  get inputs() {
    return this.children(UiInput)
  }
}

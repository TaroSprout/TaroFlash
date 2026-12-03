import PasswordSectionComponent from '@/views/settings/account-access/password-section.vue'
import { Section } from '@tests/support/vtu/section'
import { AccountAccessContentPages } from '../account-access-content/account-access-content.js'
import { PASSWORD_SECTION } from './selectors.js'

export class PasswordSection extends Section {
  static map = PASSWORD_SECTION
  static component = PasswordSectionComponent

  get section() {
    return this.el('password-section')
  }

  get current_input() {
    return this.el('password-current-input')
  }

  get current_field() {
    return this.current_input.find('input')
  }

  get password_input() {
    return this.el('password-input')
  }

  get password_field() {
    return this.password_input.find('input')
  }

  get confirm_field() {
    return this.el('password-confirm-input').find('input')
  }

  get code_input() {
    return this.el('password-code-input')
  }

  get code_field() {
    return this.code_input.find('input')
  }

  get resend_code() {
    return this.el('password-resend-code')
  }

  get submit() {
    return this.el('password-submit')
  }

  get form() {
    return this.root.find('form')
  }

  get success_panel() {
    return new AccountAccessContentPages(this).password_success
  }
}

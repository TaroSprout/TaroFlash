import { PwSection } from '../../../playwright/section'
import { LOGIN_DIALOG } from './selectors.js'

export class LoginDialog extends PwSection {
  static map = LOGIN_DIALOG

  get email() {
    return this.el('email').locator('input')
  }

  get password() {
    return this.el('password').locator('input')
  }

  get submit() {
    return this.el('submit')
  }
}

import LoginDialogComponent from '@/views/welcome/login/dialog.vue'
import LoginFormComponent from '@/views/welcome/login/form.vue'
import { Section } from '@tests/support/vtu/section'
import { LOGIN_DIALOG } from '@tests/support/views/sections/login-dialog/selectors.js'

export class LoginDialogShell extends Section {
  static map = LOGIN_DIALOG
  static component = LoginDialogComponent
  static rootless = true

  get form() {
    return this.child(LoginFormComponent)
  }
}

import LoginSheetComponent from '@/views/welcome/login/sheet.vue'
import LoginDialogComponent from '@/views/welcome/login/dialog.vue'
import AppWindowComponent from '@/components/layout-kit/app-window/index.vue'
import { Section } from '@tests/support/vtu/section'
import { LOGIN_SHEET } from './selectors.js'

export class LoginSheet extends Section {
  static map = LOGIN_SHEET
  static component = LoginSheetComponent

  get body() {
    return this.el('body')
  }

  get body_login_dialog() {
    return this.body.findComponent(LoginDialogComponent)
  }

  get login_dialog() {
    return this.child(LoginDialogComponent)
  }

  get app_window() {
    return this.child(AppWindowComponent)
  }
}

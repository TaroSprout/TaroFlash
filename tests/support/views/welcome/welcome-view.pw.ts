import { PwView } from '../../playwright/view'
import { Login } from './sections/login/login.pw'
import { WELCOME } from './selectors.js'

export class WelcomeView extends PwView {
  static map = WELCOME
  static path = '/'

  get login() {
    return new Login(this.page)
  }
}

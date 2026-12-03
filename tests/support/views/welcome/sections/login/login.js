import LoginComponent from '@/views/welcome/login/index.vue'
import { Section } from '@tests/support/vtu/section'
import { LOGIN } from './selectors.js'

export class Login extends Section {
  static map = LOGIN
  static component = LoginComponent

  get trigger() {
    return this.el('trigger')
  }
}

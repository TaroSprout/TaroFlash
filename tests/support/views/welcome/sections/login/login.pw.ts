import { PwSection } from '../../../../playwright/section'
import { LOGIN } from './selectors.js'

export class Login extends PwSection {
  static map = LOGIN

  get trigger() {
    return this.el('trigger')
  }
}

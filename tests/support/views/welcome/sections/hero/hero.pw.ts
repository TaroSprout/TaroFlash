import { PwSection } from '../../../../playwright/section'
import { WELCOME_HERO } from './selectors.js'

export class Hero extends PwSection {
  static map = WELCOME_HERO

  get login_button() {
    return this.el('login')
  }
}

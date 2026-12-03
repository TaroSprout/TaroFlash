import { PwView } from '../../playwright/view'
import { Hero } from './sections/hero/hero.pw'
import { WELCOME } from './selectors.js'

export class WelcomeView extends PwView {
  static map = WELCOME
  static path = '/'

  get hero() {
    return new Hero(this.page)
  }
}

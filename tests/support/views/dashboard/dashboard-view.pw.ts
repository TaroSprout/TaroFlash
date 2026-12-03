import { PwView } from '../../playwright/view'
import { DASHBOARD } from './selectors.js'

export class DashboardView extends PwView {
  static map = DASHBOARD
  static path = '/dashboard'

  get decks() {
    return this.el('decks')
  }
}

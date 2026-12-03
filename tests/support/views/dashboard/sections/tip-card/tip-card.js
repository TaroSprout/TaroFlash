import DashboardTipCardComponent from '@/views/dashboard/tip-card/index.vue'
import { Section } from '@tests/support/vtu/section'
import { DASHBOARD_TIP_CARD } from './selectors.js'

export class DashboardTipCard extends Section {
  static map = DASHBOARD_TIP_CARD
  static component = DashboardTipCardComponent

  get title() {
    return this.el('title')
  }

  get body() {
    return this.el('body')
  }

  get tape() {
    return this.child({ name: 'UiTape' })
  }
}

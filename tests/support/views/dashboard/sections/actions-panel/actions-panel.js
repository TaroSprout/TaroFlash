import DashboardActionsPanelComponent from '@/views/dashboard/actions-panel/index.vue'
import { Section } from '@tests/support/vtu/section'
import { DASHBOARD_ACTIONS_PANEL } from './selectors.js'

export class DashboardActionsPanel extends Section {
  static map = DASHBOARD_ACTIONS_PANEL
  static component = DashboardActionsPanelComponent

  get polaroid() {
    return this.el('polaroid')
  }

  get header() {
    return this.el('header')
  }

  get deck_count() {
    return this.el('deck-count')
  }

  get due_count() {
    return this.el('due-count')
  }
}

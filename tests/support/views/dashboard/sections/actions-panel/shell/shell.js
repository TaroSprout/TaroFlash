import DashboardActionsPanelShellComponent from '@/views/dashboard/actions-panel/shell.vue'
import { Section } from '@tests/support/vtu/section'
import { DASHBOARD_ACTIONS_PANEL_SHELL } from './selectors.js'

export class DashboardActionsPanelShell extends Section {
  static map = DASHBOARD_ACTIONS_PANEL_SHELL
  static component = DashboardActionsPanelShellComponent

  get header() {
    return this.el('header')
  }

  get body() {
    return this.el('body')
  }
}

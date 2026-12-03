import DashboardShellComponent from '@/views/dashboard/dashboard-shell.vue'
import { Section } from '@tests/support/vtu/section'
import { DASHBOARD_SHELL } from './selectors.js'

export class DashboardShell extends Section {
  static map = DASHBOARD_SHELL
  static component = DashboardShellComponent

  get left_column() {
    return this.el('left-column')
  }

  get right_column() {
    return this.el('right-column')
  }
}

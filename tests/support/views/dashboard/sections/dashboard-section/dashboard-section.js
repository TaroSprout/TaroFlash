import DashboardSectionComponent from '@/views/dashboard/dashboard-section.vue'
import { Section } from '@tests/support/vtu/section'
import { DASHBOARD_SECTION } from './selectors.js'

export class DashboardSection extends Section {
  static map = DASHBOARD_SECTION
  static component = DashboardSectionComponent

  get label() {
    return this.el('label')
  }

  get labels() {
    return this.all('label')
  }

  get subheader() {
    return this.el('subheader')
  }

  get content() {
    return this.el('content')
  }
}

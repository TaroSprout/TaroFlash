import StatsPanelComponent from '@/views/study-session/session-summary/stats-panel.vue'
import { Section } from '@tests/support/vtu/section'
import { STATS_PANEL } from './selectors.js'

export class StatsPanel extends Section {
  static map = STATS_PANEL
  static component = StatsPanelComponent

  get stats() {
    return this.el('stats')
  }

  get options_panel() {
    return this.child({ name: 'UiOptionsPanel' })
  }
}

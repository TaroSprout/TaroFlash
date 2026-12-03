import SettingsRailComponent from '@/views/settings/settings-rail.vue'
import { Section } from '@tests/support/vtu/section'
import { SETTINGS_RAIL } from './selectors.js'

export class SettingsRail extends Section {
  static map = SETTINGS_RAIL
  static component = SettingsRailComponent

  get rail() {
    return this.el('rail')
  }

  get pinned_preview() {
    return this.el('pinned-preview')
  }

  get aside() {
    return this.el('aside')
  }
}

import PageSettingsPanelComponent from '@/views/deck/page-settings-panel.vue'
import { Section } from '@tests/support/vtu/section'
import { PAGE_SETTINGS_PANEL } from './selectors.js'

export class PageSettingsPanel extends Section {
  static map = PAGE_SETTINGS_PANEL
  static component = PageSettingsPanelComponent

  get close() {
    return this.el('close')
  }

  get settings() {
    return this.el('settings')
  }

  get setting_groups() {
    const settings = this.settings
    if (!settings.exists()) return []

    return settings.findAll(':scope > *')
  }

  get face() {
    return this.el('face')
  }

  get sort() {
    return this.el('sort')
  }
}

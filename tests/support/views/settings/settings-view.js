import SettingsApp from '@/views/settings/index.vue'
import PagedWindow from '@/components/layout-kit/paged-window/index.vue'
import SettingsSaveButtonComponent from '@/views/settings/settings-save-button.vue'
import { MemberCard } from '@/components/member'
import { Section } from '@tests/support/vtu/section'
import { View } from '@tests/support/vtu/view'
import { SettingsAside } from './sections/settings-aside/settings-aside.js'
import { SettingsRail } from './sections/settings-rail/settings-rail.js'
import { SETTINGS, SETTINGS_HEADER } from './selectors.js'

class SettingsHeader extends Section {
  static map = SETTINGS_HEADER

  get header() {
    return this.el('header')
  }

  get title() {
    return this.el('header-title')
  }
}

export class SettingsView extends View {
  static map = SETTINGS
  static component = SettingsApp

  get header() {
    return new SettingsHeader(this)
  }

  get paged_window() {
    return this.child(PagedWindow)
  }

  get rail() {
    return new SettingsRail(this)
  }

  get aside() {
    return new SettingsAside(this, { root: 'settings__aside' })
  }

  get save_button() {
    return this.child(SettingsSaveButtonComponent)
  }

  get member_card() {
    return this.child(MemberCard)
  }
}

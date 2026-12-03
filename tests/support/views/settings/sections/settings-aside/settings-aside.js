import SettingsAsideComponent from '@/views/settings/settings-aside.vue'
import { Section } from '@tests/support/vtu/section'
import { OptionsPanel } from '@tests/support/components/ui-kit/options-panel/options-panel.js'
import { SettingsSaveButton } from '../settings-save-button/settings-save-button.js'
import { SETTINGS_ASIDE } from './selectors.js'

export class SettingsAside extends Section {
  static map = SETTINGS_ASIDE
  static component = SettingsAsideComponent

  get account_info() {
    return new OptionsPanel(() => this.el('account-info'), { rootless: true })
  }

  get edit_account_button() {
    return this.el('edit-account-button')
  }

  get save_button() {
    return new SettingsSaveButton(this).save_button
  }
}

import SettingsSaveButtonComponent from '@/views/settings/settings-save-button.vue'
import { Section } from '@tests/support/vtu/section'
import { SETTINGS_SAVE_BUTTON } from './selectors.js'

export class SettingsSaveButton extends Section {
  static map = SETTINGS_SAVE_BUTTON
  static component = SettingsSaveButtonComponent

  get reset_button() {
    return this.el('reset-button')
  }

  get save_button() {
    return this.el('save-button')
  }
}

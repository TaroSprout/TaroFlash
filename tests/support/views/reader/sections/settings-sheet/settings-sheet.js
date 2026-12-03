import SettingsSheetComponent from '@/views/reader/settings-sheet.vue'
import { Section } from '@tests/support/vtu/section'
import { SETTINGS_SHEET } from './selectors.js'

export class SettingsSheet extends Section {
  static map = SETTINGS_SHEET
  static component = SettingsSheetComponent
  static from_body = true

  get panel() {
    return this.el('panel')
  }
}

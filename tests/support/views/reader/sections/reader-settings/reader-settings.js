import ReaderSettingsComponent from '@/views/reader/reader-settings.vue'
import { Section } from '@tests/support/vtu/section'
import { READER_SETTINGS } from './selectors.js'

export class ReaderSettings extends Section {
  static map = READER_SETTINGS
  static component = ReaderSettingsComponent

  get close() {
    return this.el('close')
  }

  get text_size() {
    return this.el('text-size')
  }

  get paragraph_density() {
    return this.el('paragraph-density')
  }

  get speed() {
    return this.el('speed')
  }
}

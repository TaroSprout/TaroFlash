import TabAppComponent from '@/views/settings/tab-app/index.vue'
import { Section } from '@tests/support/vtu/section'
import { AudioSection } from './audio-section/audio-section.js'
import { TAB_APP } from './selectors.js'

export class TabApp extends Section {
  static map = TAB_APP
  static component = TabAppComponent

  get audio_section() {
    return new AudioSection(this)
  }
}

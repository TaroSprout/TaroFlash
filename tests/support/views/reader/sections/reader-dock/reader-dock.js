import ReaderDockComponent from '@/views/reader/dock.vue'
import ReaderControlsComponent from '@/views/reader/controls.vue'
import ReaderSettingsComponent from '@/views/reader/reader-settings.vue'
import ScrubberComponent from '@/views/reader/scrubber.vue'
import TranslationBandComponent from '@/views/reader/translation-band.vue'
import { Section } from '@tests/support/vtu/section'
import { ReaderView } from '../../reader-view.js'
import { READER_DOCK } from './selectors.js'

export class ReaderDock extends Section {
  static map = READER_DOCK
  static component = ReaderDockComponent

  get settings() {
    return this.el('settings')
  }

  get controls() {
    return new ReaderView(this, { rootless: true }).controls
  }

  get translation_band() {
    return this.child(TranslationBandComponent)
  }

  get reader_controls() {
    return this.child(ReaderControlsComponent)
  }

  get scrubber() {
    return this.child(ScrubberComponent)
  }

  get reader_settings() {
    return this.child(ReaderSettingsComponent)
  }
}

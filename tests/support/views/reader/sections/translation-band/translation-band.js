import TranslationBandComponent from '@/views/reader/translation-band.vue'
import { Section } from '@tests/support/vtu/section'
import { READER_BAND } from './selectors.js'

export class TranslationBand extends Section {
  static map = READER_BAND
  static component = TranslationBandComponent

  get scroll() {
    return this.el('scroll')
  }
}

import ReaderPageComponent from '@/views/reader/page.vue'
import { Section } from '@tests/support/vtu/section'
import { READER_PAGE } from './selectors.js'

export class ReaderPage extends Section {
  static map = READER_PAGE
  static component = ReaderPageComponent
}

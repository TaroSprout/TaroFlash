import PageStripComponent from '@/views/reader/page-strip.vue'
import { Section } from '@tests/support/vtu/section'
import { PAGE_STRIP } from './selectors.js'

export class PageStrip extends Section {
  static map = PAGE_STRIP
  static component = PageStripComponent

  get spreads() {
    return this.all('spread')
  }

  get slots() {
    return this.all('slot')
  }
}

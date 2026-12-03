import SectionHeaderComponent from '@/views/welcome/section-header.vue'
import { Section } from '@tests/support/vtu/section'
import { WELCOME_SECTION_HEADER } from './selectors.js'

export class SectionHeader extends Section {
  static map = WELCOME_SECTION_HEADER
  static component = SectionHeaderComponent

  get heading() {
    return this.el('heading')
  }

  get subtitle() {
    return this.el('subtitle')
  }

  get rule() {
    return this.el('rule')
  }
}

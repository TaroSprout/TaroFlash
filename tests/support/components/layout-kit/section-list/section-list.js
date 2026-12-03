import SectionListComponent from '@/components/layout-kit/section-list.vue'
import { Section } from '@tests/support/vtu/section'
import { SECTION_LIST } from './selectors.js'

export class SectionList extends Section {
  static map = SECTION_LIST
  static component = SectionListComponent
}

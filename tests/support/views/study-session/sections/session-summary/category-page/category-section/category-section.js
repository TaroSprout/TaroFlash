import CategorySectionComponent from '@/views/study-session/session-summary/category-page/category-section.vue'
import { Section } from '@tests/support/vtu/section'
import { CATEGORY_SECTION } from './selectors.js'

export class CategorySection extends Section {
  static map = CATEGORY_SECTION
  static component = CategorySectionComponent

  section(name) {
    return this.keyed('section-', name)
  }

  heading(name) {
    return this.keyed('section-heading-', name)
  }

  get summary_cards() {
    return this.children({ name: 'SummaryCard' })
  }
}

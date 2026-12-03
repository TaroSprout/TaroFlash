import CategoryPageComponent from '@/views/study-session/session-summary/category-page/index.vue'
import { Section } from '@tests/support/vtu/section'
import { CATEGORY_PAGE } from './selectors.js'

const stub = (id) => `[data-testid="${id}"]`

export class CategoryPage extends Section {
  static map = CATEGORY_PAGE
  static component = CategoryPageComponent

  get content() {
    return this.el('content')
  }

  get empty() {
    return this.el('empty')
  }

  get editor() {
    return this.child({ name: 'SummaryCardEditor' })
  }

  get editor_stub() {
    return this.root.find(stub('summary-card-editor-stub'))
  }

  section_stub(name) {
    return this.root.find(stub(`category-section-stub-${name}`))
  }
}

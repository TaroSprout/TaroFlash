import DirectoryPageComponent from '@/components/layout-kit/paged-window/directory-page.vue'
import { Section } from '@tests/support/vtu/section'
import { OPTIONS_PANEL } from '@tests/support/components/ui-kit/options-panel/selectors.js'
import { DIRECTORY_PAGE } from './selectors.js'

const CARD = `[data-testid="${OPTIONS_PANEL.block}__card"]`

export class DirectoryPage extends Section {
  static map = DIRECTORY_PAGE
  static component = DirectoryPageComponent

  nav_group(key) {
    return this.keyed('nav-group--', key)
  }

  get cards() {
    if (!this.root.exists()) return []

    return this.root.findAll(CARD)
  }

  card(value) {
    if (!this.root.exists()) return this.root

    return this.root.find(`${CARD}[data-value="${value}"]`)
  }
}

import TabDesignComponent from '@/views/deck-settings/tab-design/index.vue'
import { Section } from '@tests/support/vtu/section'
import { TAB_DESIGN } from './selectors.js'

export class TabDesign extends Section {
  static map = TAB_DESIGN
  static component = TabDesignComponent

  get inline_preview() {
    return this.el('inline-preview')
  }

  get preview() {
    return this.child({ name: 'DeckDesignPreview' })
  }
}

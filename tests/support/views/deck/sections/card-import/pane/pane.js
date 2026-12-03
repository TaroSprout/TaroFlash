import PaneComponent from '@/views/deck/card-import/pane.vue'
import { Section } from '@tests/support/vtu/section'
import { CARD_IMPORT_PANE } from './selectors.js'

export class CardImportPane extends Section {
  static map = CARD_IMPORT_PANE
  static component = PaneComponent

  get empty() {
    return this.el('empty')
  }

  get preview_grid() {
    return this.child({ name: 'PreviewGrid' })
  }

  get preview_list() {
    return this.child({ name: 'PreviewList' })
  }
}

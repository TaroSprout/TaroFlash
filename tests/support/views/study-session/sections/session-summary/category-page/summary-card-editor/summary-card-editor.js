import SummaryCardEditorComponent from '@/views/study-session/session-summary/category-page/summary-card-editor.vue'
import { Section } from '@tests/support/vtu/section'
import { SUMMARY_CARD_EDITOR } from './selectors.js'

const stub = (id) => `[data-testid="${id}"]`

export class SummaryCardEditor extends Section {
  static map = SUMMARY_CARD_EDITOR
  static component = SummaryCardEditorComponent

  get editor() {
    return this.el('card-editor')
  }

  get card_edit_stub() {
    return this.root.find(stub('study-card-edit-stub'))
  }

  get card_edit_stub_update() {
    return this.root.find(stub('study-card-edit-stub__emit-update'))
  }
}

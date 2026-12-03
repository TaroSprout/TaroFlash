import TermSheetComponent from '@/views/reader/term-popover/term-sheet.vue'
import TermCardComponent from '@/views/reader/term-popover/term-card.vue'
import UiPopover from '@/components/ui-kit/popover.vue'
import { Section } from '@tests/support/vtu/section'
import { TERM_SHEET } from './selectors.js'

export class TermSheet extends Section {
  static map = TERM_SHEET
  static component = TermSheetComponent
  static from_body = true
  static rootless = true

  get popover() {
    return new TermSheet(this.scope, { rootless: false }).root
  }

  get card() {
    return this.el('card')
  }

  get card_in_tree() {
    return new TermSheet(this.mounted(), { from_body: false }).card
  }

  get term_card() {
    return this.mounted().findComponent(TermCardComponent)
  }

  get ui_popover() {
    return this.mounted().findComponent(UiPopover)
  }
}

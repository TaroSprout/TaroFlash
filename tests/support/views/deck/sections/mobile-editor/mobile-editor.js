import MobileEditorComponent from '@/views/deck/mobile-editor/index.vue'
import { Section } from '@tests/support/vtu/section'
import { DialogCard } from '@tests/support/components/layout-kit/dialog-card/dialog-card'
import { DialogCardHeader } from '@tests/support/components/layout-kit/dialog-card/dialog-card-header/dialog-card-header'
import { MOBILE_CARD_EDITOR } from './selectors.js'

export class MobileCardEditor extends Section {
  static map = MOBILE_CARD_EDITOR
  static component = MobileEditorComponent
  static from_body = true

  get dialog_card() {
    return new DialogCard(this, { rootless: true })
  }

  get header() {
    return new DialogCardHeader(this)
  }

  get toolbar() {
    return this.dialog_card.toolbar
  }

  get in_toolbar() {
    return new MobileCardEditor(() => this.toolbar, { rootless: true, from_body: false })
  }

  get close() {
    return this.dialog_card.close
  }

  get header_end() {
    return this.el('header-end')
  }

  get prev() {
    return this.el('prev')
  }

  get next() {
    return this.el('next')
  }
}

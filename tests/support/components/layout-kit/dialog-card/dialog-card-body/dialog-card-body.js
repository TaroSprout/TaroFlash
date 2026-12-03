import DialogCardBodyComponent from '@/components/layout-kit/dialog-card/dialog-card-body.vue'
import { Section } from '@tests/support/vtu/section'
import { ScrollRegion } from '@tests/support/components/layout-kit/scroll-region/scroll-region'
import { DIALOG_CARD_BODY } from './selectors.js'

export class DialogCardBody extends Section {
  static map = DIALOG_CARD_BODY
  static component = DialogCardBodyComponent

  get scroller() {
    return new ScrollRegion(this, { rootless: true }).scroller
  }
}

import DialogCardPagerComponent from '@/components/layout-kit/dialog-card/dialog-card-pager.vue'
import { Section } from '@tests/support/vtu/section'
import { DIALOG_CARD_PAGER } from './selectors.js'

export class DialogCardPager extends Section {
  static map = DIALOG_CARD_PAGER
  static component = DialogCardPagerComponent
}

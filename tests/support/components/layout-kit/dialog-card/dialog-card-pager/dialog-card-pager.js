import DialogCardPagerComponent from '@/components/layout-kit/dialog-card/dialog-card-pager.vue'
import { Section } from '@tests/support/vtu/section'
import { mountComponent } from '@tests/support/vtu/mount'
import { DIALOG_CARD_PAGER } from './selectors.js'

export class DialogCardPager extends Section {
  static map = DIALOG_CARD_PAGER
  static component = DialogCardPagerComponent

  static mount_within(Host, options) {
    const wrapper = mountComponent(Host, options)
    const section = new this(wrapper)
    section.wrapper = wrapper

    return section
  }
}

import UiPopover from '@/components/ui-kit/popover.vue'
import { Section } from '@tests/support/vtu/section'
import { mountComponent } from '@tests/support/vtu/mount'
import { POPOVER } from './selectors.js'

export class Popover extends Section {
  static map = POPOVER
  static component = UiPopover

  static mount_within(Host, options) {
    const wrapper = mountComponent(Host, options)
    const section = new this(wrapper)
    section.wrapper = wrapper

    return section
  }

  get arrow() {
    return this.el('arrow')
  }

  get arrow_svg() {
    return this.arrow.find('svg')
  }
}

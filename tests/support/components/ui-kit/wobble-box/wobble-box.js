import UiWobbleBox from '@/components/ui-kit/wobble-box.vue'
import { Section } from '@tests/support/vtu/section'
import { mountComponent } from '@tests/support/vtu/mount'
import { WOBBLE_BOX } from './selectors.js'

export class WobbleBox extends Section {
  static map = WOBBLE_BOX
  static component = UiWobbleBox

  static mount_within(Host, options) {
    const wrapper = mountComponent(Host, options)
    const section = new this(wrapper)
    section.wrapper = wrapper

    return section
  }

  get instances() {
    return this.children(UiWobbleBox, WobbleBox)
  }

  get box() {
    return this.root.find(`[data-testid="${this.block}"]`)
  }

  get svg() {
    return this.root.find('svg')
  }

  get filter() {
    return this.root.find('filter')
  }

  get turbulence() {
    return this.root.find('feTurbulence')
  }
}

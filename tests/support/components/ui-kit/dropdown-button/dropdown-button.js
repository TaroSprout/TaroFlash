import UiDropdownButton from '@/components/ui-kit/dropdown-button/index.vue'
import UiButton from '@/components/ui-kit/button/index.vue'
import UiPopover from '@/components/ui-kit/popover.vue'
import { Section } from '@tests/support/vtu/section'
import { mountComponent } from '@tests/support/vtu/mount'
import { DROPDOWN_BUTTON } from './selectors.js'

export class DropdownButton extends Section {
  static map = DROPDOWN_BUTTON
  static component = UiDropdownButton

  static mount_within(Host, options) {
    const wrapper = mountComponent(Host, options)
    const section = new this(wrapper)
    section.wrapper = wrapper

    return section
  }

  get container() {
    return this.scope_root.find(`[data-testid="${this.block}"]`)
  }

  get button() {
    return this.el('button')
  }

  get button_component() {
    return this.child(UiButton)
  }

  get trigger_wrap() {
    return this.el('trigger-wrap')
  }

  get trigger() {
    return this.el('trigger')
  }

  get popover() {
    return this.child(UiPopover)
  }

  get popup() {
    return new DropdownButton(null, { from_body: true })
  }

  get menu() {
    return this.el('menu')
  }

  get option() {
    return this.el('option')
  }

  get options() {
    return this.all('option')
  }

  get separators() {
    return this.all('separator')
  }

  option_icon(index) {
    return this.options[index].find('svg, img, [data-testid]')
  }

  option_spans(index) {
    return this.options[index].findAll('span')
  }
}

import UiToggle from '@/components/ui-kit/toggle.vue'
import { Section } from '@tests/support/vtu/section'
import { TOGGLE } from './selectors.js'

export class Toggle extends Section {
  static map = TOGGLE
  static component = UiToggle

  get label() {
    return this.el('label')
  }

  get switch() {
    return this.el('switch')
  }

  get switch_handle() {
    return this.el('switch-handle')
  }

  get checkbox() {
    return this.root.find('input[type="checkbox"]')
  }
}

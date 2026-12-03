import UiRadio from '@/components/ui-kit/radio.vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import { Section } from '@tests/support/vtu/section'
import { RADIO } from './selectors.js'

export class Radio extends Section {
  static map = RADIO
  static component = UiRadio

  get icons() {
    return this.children(UiIcon)
  }
}

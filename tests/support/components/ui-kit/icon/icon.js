import UiIcon from '@/components/ui-kit/icon.vue'
import { Section } from '@tests/support/vtu/section'
import { ICON } from './selectors.js'

export class Icon extends Section {
  static map = ICON
  static component = UiIcon
}

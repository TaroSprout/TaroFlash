import UiTappable from '@/components/ui-kit/tappable.vue'
import { Section } from '@tests/support/vtu/section'
import { TAPPABLE } from './selectors.js'

export class Tappable extends Section {
  static map = TAPPABLE
  static component = UiTappable
}

import HandIconComponent from '@/game/components/hand-icon/index.vue'
import { Section } from '@tests/support/vtu/section'
import { HAND_ICON } from './selectors.js'

export class HandIcon extends Section {
  static map = HAND_ICON
  static component = HandIconComponent
}

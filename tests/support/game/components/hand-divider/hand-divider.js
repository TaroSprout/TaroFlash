import HandDividerComponent from '@/game/components/hand-divider/index.vue'
import { Section } from '@tests/support/vtu/section'
import { HAND_DIVIDER } from './selectors.js'

export class HandDivider extends Section {
  static map = HAND_DIVIDER
  static component = HandDividerComponent
}

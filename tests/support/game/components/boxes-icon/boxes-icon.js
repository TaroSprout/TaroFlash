import BoxesIconComponent from '@/game/components/boxes-icon/index.vue'
import { Section } from '@tests/support/vtu/section'
import { BOXES_ICON } from './selectors.js'

export class BoxesIcon extends Section {
  static map = BOXES_ICON
  static component = BoxesIconComponent
}

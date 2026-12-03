import FrameComponent from '@/layout-context/frame.vue'
import { Section } from '@tests/support/vtu/section'
import { LAYOUT_FRAME } from './selectors.js'

export class LayoutFrame extends Section {
  static map = LAYOUT_FRAME
  static component = FrameComponent
}

import CrossfadeResizeComponent from '@/components/layout-kit/crossfade-resize.vue'
import { Section } from '@tests/support/vtu/section'
import { CROSSFADE_RESIZE } from './selectors.js'

export class CrossfadeResize extends Section {
  static map = CROSSFADE_RESIZE
  static component = CrossfadeResizeComponent
}

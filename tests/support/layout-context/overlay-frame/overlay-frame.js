import { DOMWrapper } from '@vue/test-utils'
import OverlayFrameComponent from '@/layout-context/overlay-frame.vue'
import { Section } from '@tests/support/vtu/section'
import { OVERLAY_FRAME } from './selectors.js'

export class OverlayFrame extends Section {
  static map = OVERLAY_FRAME
  static component = OverlayFrameComponent

  static resolved(selector) {
    return new DOMWrapper(document.documentElement).find(selector)
  }

  layer(name) {
    return this.keyed('layer-', name)
  }

  get layers() {
    const root = this.root
    if (!root.exists()) return []

    return root.findAll(`[data-testid^="${this.keyed_testid('layer-', '')}"]`)
  }
}

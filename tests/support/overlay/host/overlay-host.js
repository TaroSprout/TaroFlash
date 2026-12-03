import OverlayHostComponent from '@/overlay/host.vue'
import { Section } from '@tests/support/vtu/section'
import { OverlayBackdrop } from './overlay-backdrop.js'
import { OVERLAY_HOST } from './selectors.js'

export class OverlayHost extends Section {
  static map = OVERLAY_HOST
  static component = OverlayHostComponent

  get backdrop() {
    return new OverlayBackdrop()
  }
}

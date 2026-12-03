import FaceOverlayComponent from '@/components/card/face-overlay.vue'
import { Section } from '@tests/support/vtu/section'
import { FACE_OVERLAY } from './selectors.js'

export class FaceOverlay extends Section {
  static map = FACE_OVERLAY
  static component = FaceOverlayComponent

  get error() {
    return this.el('error')
  }

  get dismiss_error() {
    return this.el('dismiss-error')
  }

  get browse() {
    return this.el('browse')
  }
}

import { Section } from '@tests/support/vtu/section'
import { OVERLAY_BACKDROP } from './selectors.js'

export class OverlayBackdrop extends Section {
  static map = OVERLAY_BACKDROP
  static from_body = true
}

import { Section } from '@tests/support/vtu/section'
import { OVERLAY_LAYER } from './selectors.js'

export class OverlayLayer extends Section {
  static map = OVERLAY_LAYER
  static from_body = true

  static named(name) {
    return new OverlayLayer(null, { block: `${OVERLAY_LAYER.block}-${name}` })
  }
}

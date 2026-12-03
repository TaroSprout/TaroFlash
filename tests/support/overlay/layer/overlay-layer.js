import OverlayLayerComponent from '@/overlay/layer.vue'
import { Section } from '@tests/support/vtu/section'
import { OVERLAY_LAYER } from './selectors.js'

export class OverlayLayer extends Section {
  static map = OVERLAY_LAYER
  static component = OverlayLayerComponent
  static from_body = true

  static with_id(id) {
    return this.every().find((layer) => layer.attr('data-overlay-id') === id)
  }

  static in_slot(slot) {
    return new this(slot, { from_body: false })
  }
}

import OverlayLayerComponent from '@/overlay/layer.vue'
import { OverlayLayer } from './overlay-layer.js'

export class MountableOverlayLayer extends OverlayLayer {
  static component = OverlayLayerComponent
}

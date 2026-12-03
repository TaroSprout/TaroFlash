import UiFinishFace from '@/components/ui-kit/finish-layer/face.vue'
import { Section } from '@tests/support/vtu/section'
import { FINISH_LAYER } from './selectors.js'

export class FinishLayer extends Section {
  static map = FINISH_LAYER
  static component = UiFinishFace

  get clip() {
    return this.el('clip')
  }

  get base() {
    return this.el('base')
  }

  get ground() {
    return this.el('ground')
  }

  get content() {
    return this.el('content')
  }

  get lights() {
    return this.all('light')
  }

  get sweep_clock() {
    return this.el('sweep-clock')
  }

  get sheen() {
    return this.fallback_layer('sheen')
  }

  fallback_layer(name) {
    return this.keyed('', name)
  }

  get sweeps() {
    return this.root.findAll('.finish-sweep')
  }

  get canvases() {
    return this.root.findAll('canvas')
  }
}

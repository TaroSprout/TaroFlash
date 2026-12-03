import UiFinishFace from '@/components/ui-kit/finish-layer/face.vue'
import { Section } from '@tests/support/vtu/section'
import { FINISH_LAYER } from './selectors.js'

export class FinishLayer extends Section {
  static map = FINISH_LAYER
  static component = UiFinishFace

  get ground() {
    return this.el('ground')
  }

  get content() {
    return this.el('content')
  }
}

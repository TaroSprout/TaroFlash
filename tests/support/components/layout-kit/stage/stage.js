import StageComponent from '@/components/layout-kit/stage/index.vue'
import { Section } from '@tests/support/vtu/section'
import { STAGE } from './selectors.js'

export class Stage extends Section {
  static map = STAGE
  static component = StageComponent

  get surface() {
    return this.el('surface')
  }

  get clip() {
    return this.el('clip')
  }

  get content() {
    return this.el('content')
  }

  get escape() {
    return this.outer('escape')
  }
}

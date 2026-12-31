import BoxComponent from '@/game/components/box/index.vue'
import { Section } from '@tests/support/vtu/section'
import { BOX } from './selectors.js'

class BoxLid extends Section {
  static map = BOX
  static rootless = true

  get name() {
    return this.el('name')
  }

  get wood() {
    return this.el('lid-wood')
  }

  get ink() {
    return this.el('ink')
  }
}

export class Box extends Section {
  static map = BOX
  static component = BoxComponent

  get layers() {
    return this.el('layers').findAll(':scope > *')
  }

  get lid() {
    return new BoxLid(() => this.el('lid'))
  }

  get shadow() {
    return this.el('shadow')
  }

  get cards() {
    return this.all('card')
  }
}

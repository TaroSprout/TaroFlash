import { gsap } from 'gsap'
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

  get lid_openness() {
    return Number(this.root.element.style.getPropertyValue('--box-lid-open'))
  }

  get lid_slides() {
    return gsap.getTweensOf(this.root.element).filter((tween) => tween.progress() < 1)
  }

  get shadow() {
    return this.el('shadow')
  }

  get cards() {
    return this.all('card')
  }

  get runs() {
    return this.all('run')
  }

  get run_shades() {
    return this.all('run-shade')
  }

  get dividers() {
    return this.all('divider')
  }

  get divider_names() {
    return this.all('divider-name')
  }
}

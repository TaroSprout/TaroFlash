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

  get lid_rise() {
    return Number(this.root.element.style.getPropertyValue('--box-lid-rise'))
  }

  get lid_slides() {
    return gsap.getTweensOf(this.root.element).filter((tween) => tween.progress() < 1)
  }

  get shadow() {
    return this.el('shadow')
  }

  get lid_shadow() {
    return this.el('lid-shadow')
  }

  get lid_shade() {
    return this.el('lid-shade')
  }

  get far_end() {
    return this.el('far-end')
  }

  get inside() {
    return this.el('inside')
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

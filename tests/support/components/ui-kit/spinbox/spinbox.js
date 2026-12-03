import UiSpinbox from '@/components/ui-kit/spinbox/index.vue'
import UiSpinboxButton from '@/components/ui-kit/spinbox/button.vue'
import { Section } from '@tests/support/vtu/section'
import { SPINBOX, SPINBOX_BUTTON, SPINBOX_CONTAINER, SPINBOX_PARTS } from './selectors.js'

export class SpinboxBox extends Section {
  static map = SPINBOX
}

export class SpinboxParts extends Section {
  static map = SPINBOX_PARTS
}

export class SpinboxButton extends Section {
  static map = SPINBOX_BUTTON
  static component = UiSpinboxButton

  get button() {
    return this.root.find('button')
  }
}

export class Spinbox extends Section {
  static map = SPINBOX_CONTAINER
  static component = UiSpinbox

  get box() {
    return new SpinboxBox(this)
  }

  get parts() {
    return new SpinboxParts(this)
  }

  get label() {
    return this.parts.el('label')
  }

  get decrement() {
    return this.parts.el('decrement')
  }

  get value() {
    return this.parts.el('value')
  }

  get input() {
    return this.parts.el('input')
  }

  get increment() {
    return this.parts.el('increment')
  }
}

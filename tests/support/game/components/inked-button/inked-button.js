import InkedButtonComponent from '@/game/components/inked-button/index.vue'
import { Section } from '@tests/support/vtu/section'
import { INKED_BUTTON } from './selectors.js'

export class InkedButton extends Section {
  static map = INKED_BUTTON
  static component = InkedButtonComponent

  get label() {
    return this.el('label')
  }

  get flourishes() {
    return this.root.findAll('img')
  }
}

import UiTape from '@/components/ui-kit/tape.vue'
import { Section } from '@tests/support/vtu/section'
import { TAPE } from './selectors.js'

export class Tape extends Section {
  static map = TAPE
  static component = UiTape

  get label() {
    return this.el('label')
  }
}

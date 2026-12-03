import UiInput from '@/components/ui-kit/input.vue'
import { Section } from '@tests/support/vtu/section'
import { INPUT, INPUT_CONTAINER } from './selectors.js'

export class InputBox extends Section {
  static map = INPUT
}

export class Input extends Section {
  static map = INPUT_CONTAINER
  static component = UiInput

  get box() {
    return new InputBox(this)
  }

  get label() {
    return this.root.find('span')
  }

  get field() {
    return this.root.find('input')
  }
}

import UiPaperclips from '@/components/ui-kit/paperclips.vue'
import { Section } from '@tests/support/vtu/section'
import { PAPERCLIPS } from './selectors.js'

export class Paperclips extends Section {
  static map = PAPERCLIPS
  static component = UiPaperclips

  get icon() {
    return this.el('icon')
  }

  get icons() {
    return this.all('icon')
  }

  get skeleton() {
    return this.el('skeleton')
  }

  get amount() {
    return this.el('amount')
  }
}

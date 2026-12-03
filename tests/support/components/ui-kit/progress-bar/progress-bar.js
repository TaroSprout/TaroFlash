import UiProgressBar from '@/components/ui-kit/progress-bar.vue'
import { Section } from '@tests/support/vtu/section'
import { PROGRESS_BAR } from './selectors.js'

export class ProgressBar extends Section {
  static map = PROGRESS_BAR
  static component = UiProgressBar

  get fill() {
    return this.el('fill')
  }

  get label() {
    return this.el('label')
  }

  get label_fill() {
    return this.el('label-fill')
  }
}

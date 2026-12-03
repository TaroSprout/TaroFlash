import UiTagButton from '@/components/ui-kit/tag-button.vue'
import { Section } from '@tests/support/vtu/section'
import { TAG_BUTTON } from './selectors.js'

export class TagButton extends Section {
  static map = TAG_BUTTON
  static component = UiTagButton

  get hover_fx() {
    return this.el('hover-fx')
  }
}

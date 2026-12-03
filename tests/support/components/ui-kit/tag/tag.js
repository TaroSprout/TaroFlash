import UiTag from '@/components/ui-kit/tag.vue'
import { Section } from '@tests/support/vtu/section'
import { TAG } from './selectors.js'

export class Tag extends Section {
  static map = TAG
  static component = UiTag
}

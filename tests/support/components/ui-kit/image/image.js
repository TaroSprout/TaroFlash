import UiImage from '@/components/ui-kit/image.vue'
import { Section } from '@tests/support/vtu/section'
import { IMAGE } from './selectors.js'

export class Image extends Section {
  static map = IMAGE
  static component = UiImage

  get img() {
    return this.root.find('img')
  }
}

import CardFaceComponent from '@/components/card/card-face.vue'
import { Section } from '@tests/support/vtu/section'
import { CARD_FACE } from './selectors.js'

export class CardFace extends Section {
  static map = CARD_FACE
  static component = CardFaceComponent

  get image_region() {
    return this.el('image-region')
  }

  get text_region() {
    return this.el('text-region')
  }

  get image() {
    return this.el('image')
  }

  get front() {
    return this.el('front')
  }

  get back() {
    return this.el('back')
  }
}

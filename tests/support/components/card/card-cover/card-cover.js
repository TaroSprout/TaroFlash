import CardCoverComponent from '@/components/card/card-cover.vue'
import { Section } from '@tests/support/vtu/section'
import { CARD_COVER } from './selectors.js'

export class CardCover extends Section {
  static map = CARD_COVER
  static component = CardCoverComponent

  get image() {
    return this.el('image')
  }

  get icon() {
    return this.el('icon')
  }
}

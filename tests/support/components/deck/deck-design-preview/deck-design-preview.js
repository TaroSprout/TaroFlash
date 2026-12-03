import DeckDesignPreviewComponent from '@/components/deck/deck-design-preview.vue'
import Card from '@/components/card/index.vue'
import CardFace from '@/components/card/card-face.vue'
import { Section } from '@tests/support/vtu/section'
import { DECK_DESIGN_PREVIEW } from './selectors.js'

export class DeckDesignPreview extends Section {
  static map = DECK_DESIGN_PREVIEW
  static component = DeckDesignPreviewComponent

  get card() {
    return this.child(Card)
  }

  get cards() {
    return this.children(Card)
  }

  get face() {
    return this.child(CardFace)
  }
}

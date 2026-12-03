import DeckThumbnailComponent from '@/components/deck/deck-thumbnail.vue'
import Card from '@/components/card/index.vue'
import UiTappable from '@/components/ui-kit/tappable.vue'
import { Section } from '@tests/support/vtu/section'
import { DECK_THUMBNAIL } from './selectors.js'

export class DeckThumbnail extends Section {
  static map = DECK_THUMBNAIL
  static component = DeckThumbnailComponent

  get lock() {
    return this.el('lock')
  }

  get corner_action() {
    return this.el('corner-action')
  }

  get title() {
    return this.el('title')
  }

  get card_count() {
    return this.el('card-count')
  }

  get card() {
    return this.child(Card)
  }

  get tappable() {
    return this.child(UiTappable)
  }

  slotted(testid) {
    return this.root.find(`[data-testid="${testid}"]`)
  }
}

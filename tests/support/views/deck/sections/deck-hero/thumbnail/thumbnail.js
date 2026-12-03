import ThumbnailComponent from '@/views/deck/deck-hero/thumbnail.vue'
import { DeckThumbnail } from '@/components/deck'
import { Section } from '@tests/support/vtu/section'
import { DECK_HERO_THUMBNAIL } from './selectors.js'

export class DeckHeroThumbnail extends Section {
  static map = DECK_HERO_THUMBNAIL
  static component = ThumbnailComponent

  get settings_button() {
    return this.el('settings-button')
  }

  get deck_thumbnail() {
    return this.child(DeckThumbnail)
  }
}

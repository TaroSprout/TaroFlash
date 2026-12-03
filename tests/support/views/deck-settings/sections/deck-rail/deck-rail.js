import DeckRailComponent from '@/views/deck-settings/deck-rail.vue'
import { Section } from '@tests/support/vtu/section'
import { DECK_RAIL } from './selectors.js'

export class DeckRail extends Section {
  static map = DECK_RAIL
  static component = DeckRailComponent

  get rail() {
    return this.el('rail')
  }

  get pinned_preview() {
    return this.el('pinned-preview')
  }

  get aside_track() {
    return this.el('aside-track')
  }

  get aside() {
    return this.el('aside')
  }

  get aside_in_track() {
    return new DeckRail(() => this.aside_track).aside
  }
}

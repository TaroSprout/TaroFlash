import UiPinnedCard from '@/components/ui-kit/pinned-card.vue'
import { Section } from '@tests/support/vtu/section'
import { PINNED_CARD } from './selectors.js'

export class PinnedCard extends Section {
  static map = PINNED_CARD
  static component = UiPinnedCard

  get paperclip() {
    return this.el('paperclip')
  }

  get card() {
    return this.el('card')
  }

  get swing() {
    return this.el('swing')
  }
}

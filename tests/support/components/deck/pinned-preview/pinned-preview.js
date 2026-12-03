import PinnedPreviewComponent from '@/components/deck/pinned-preview.vue'
import DeckDesignPreviewComponent from '@/components/deck/deck-design-preview.vue'
import { Section } from '@tests/support/vtu/section'
import { PinnedCard } from '@tests/support/components/ui-kit/pinned-card/pinned-card.js'
import { PINNED_CARD } from '@tests/support/components/ui-kit/pinned-card/selectors.js'
import { PINNED_PREVIEW } from './selectors.js'

class HostedPinnedCard extends PinnedCard {
  static map = { ...PINNED_CARD, rootless: true }
}

export class PinnedPreview extends Section {
  static map = PINNED_PREVIEW
  static component = PinnedPreviewComponent

  get shadow_card() {
    return this.el('shadow-card')
  }

  get preview() {
    return this.el('preview')
  }

  get design_preview() {
    return this.child(DeckDesignPreviewComponent)
  }

  get pinned_card() {
    return new HostedPinnedCard(this)
  }
}

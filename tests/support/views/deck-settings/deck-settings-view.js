import DeckSettings from '@/views/deck-settings/index.vue'
import PagedWindow from '@/components/layout-kit/paged-window/index.vue'
import DeckPinnedPreview from '@/components/deck/pinned-preview.vue'
import { Section } from '@tests/support/vtu/section'
import { View } from '@tests/support/vtu/view'
import { DeckRail } from './sections/deck-rail/deck-rail.js'
import { DECK_SETTINGS, DECK_SETTINGS_HEADER } from './selectors.js'

class DeckSettingsHeader extends Section {
  static map = DECK_SETTINGS_HEADER

  get header() {
    return this.el('header')
  }

  get title() {
    return this.el('header-title')
  }
}

export class DeckSettingsView extends View {
  static map = DECK_SETTINGS
  static component = DeckSettings

  get header() {
    return new DeckSettingsHeader(this)
  }

  get paged_window() {
    return this.child(PagedWindow)
  }

  get pinned_preview() {
    return this.child(DeckPinnedPreview)
  }

  get rail() {
    return new DeckRail(this)
  }
}

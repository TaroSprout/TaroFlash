import UiOptionsPanel from '@/components/ui-kit/options-panel/index.vue'
import UiTappable from '@/components/ui-kit/tappable.vue'
import { Section } from '@tests/support/vtu/section'
import { ScrollRegionParts } from '@tests/support/components/layout-kit/scroll-region/scroll-region'
import { OPTIONS_PANEL } from './selectors.js'

export class OptionsPanel extends Section {
  static map = OPTIONS_PANEL
  static component = UiOptionsPanel

  reblocked(block) {
    return new OptionsPanel(this.scope, { block })
  }

  get content() {
    return this.el('content')
  }

  get overlay() {
    return this.el('overlay')
  }

  get cards() {
    return this.all('card')
  }

  card(value) {
    return this.root.find(`[data-testid="${this.testid('card')}"][data-value="${value}"]`)
  }

  get tappable() {
    return this.child(UiTappable)
  }

  get scroll_region() {
    return new ScrollRegionParts(this)
  }
}

import AdvancedRevealComponent from '@/views/deck-settings/tab-review-pacing/advanced-reveal.vue'
import { Section } from '@tests/support/vtu/section'
import { Icon } from '@tests/support/components/ui-kit/icon/icon.js'
import { ADVANCED_REVEAL } from './selectors.js'

export class AdvancedReveal extends Section {
  static map = ADVANCED_REVEAL
  static component = AdvancedRevealComponent

  get badge() {
    return this.el('badge')
  }

  get badge_content() {
    return this.el('badge-content')
  }

  get scrim() {
    return this.el('scrim')
  }

  get fields() {
    return this.el('fields')
  }

  get fields_content() {
    return this.el('fields-content')
  }

  get in_fields() {
    return new AdvancedReveal(() => this.fields, { rootless: true })
  }

  get badge_icon() {
    return new Icon(() => this.badge_content).root
  }
}

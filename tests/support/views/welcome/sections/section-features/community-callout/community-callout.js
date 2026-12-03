import CommunityCalloutComponent from '@/views/welcome/section-features/community-callout.vue'
import { Section } from '@tests/support/vtu/section'
import { COMMUNITY_CALLOUT } from './selectors.js'

export class CommunityCallout extends Section {
  static map = COMMUNITY_CALLOUT
  static component = CommunityCalloutComponent

  get image() {
    return this.el('image')
  }

  get copy() {
    return this.el('copy')
  }

  get text_block() {
    return this.el('text')
  }

  get roadmap_link() {
    return this.el('roadmap-link')
  }
}

import ScrollRegionComponent from '@/components/layout-kit/scroll-region/index.vue'
import { Section } from '@tests/support/vtu/section'
import { ScrollBar } from '@tests/support/components/ui-kit/scroll-bar/scroll-bar.js'
import { SCROLL_REGION } from './selectors.js'

export class ScrollRegion extends Section {
  static map = SCROLL_REGION
  static component = ScrollRegionComponent

  get scroller() {
    return this.el('scroller')
  }

  get reveal_strip() {
    return this.el('reveal-strip')
  }

  get handle() {
    return this.el('handle')
  }

  get thumb() {
    return new ScrollBar(this, { rootless: true }).thumb
  }
}

import ScrollRegionComponent from '@/components/layout-kit/scroll-region/index.vue'
import { Section } from '@tests/support/vtu/section'
import { SCROLL_BAR } from '@tests/support/components/ui-kit/scroll-bar/selectors.js'
import { SCROLL_REGION } from './selectors.js'

class ScrollBarParts extends Section {
  static map = { ...SCROLL_BAR, rootless: true }

  get thumb() {
    return this.el('thumb')
  }
}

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
    return new ScrollBarParts(this).thumb
  }
}

export class ScrollRegionParts extends Section {
  static map = { ...SCROLL_REGION, rootless: true }

  get scroller() {
    return this.el('scroller')
  }

  get handle() {
    return this.el('handle')
  }
}

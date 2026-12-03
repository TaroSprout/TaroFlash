import AppFrameComponent from '@/layout-context/app-frame.vue'
import { Section } from '@tests/support/vtu/section'
import { PAGE_SCROLL_REGION } from '@tests/support/views/app-shell/selectors.js'
import { APP_FRAME } from './selectors.js'

class PageScrollRegion extends Section {
  static map = PAGE_SCROLL_REGION
}

export class AppFrame extends Section {
  static map = APP_FRAME
  static component = AppFrameComponent

  get header() {
    return this.el('header')
  }

  get content() {
    return this.el('content')
  }

  get column() {
    return this.el('column')
  }

  get content_column() {
    return this.content.find('[data-column="content"]')
  }

  get dock() {
    return this.el('dock')
  }

  get page_scroll() {
    return this.el('page-scroll')
  }

  get page_scroll_region() {
    return new PageScrollRegion(this.scope).root
  }
}

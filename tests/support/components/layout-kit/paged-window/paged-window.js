import PagedWindowComponent from '@/components/layout-kit/paged-window/index.vue'
import { Section } from '@tests/support/vtu/section'
import { DirectoryPage } from './directory-page/directory-page.js'
import { PAGED_WINDOW } from './selectors.js'

export class PagedWindow extends Section {
  static map = PAGED_WINDOW
  static component = PagedWindowComponent

  get sidebar() {
    return this.el('sidebar')
  }

  get close_button() {
    return this.el('close-button')
  }

  get tab() {
    return this.el('tab')
  }

  get tabs() {
    return this.all('tab')
  }

  get content_row() {
    return this.el('content-row')
  }

  get main() {
    return this.el('main')
  }

  get page() {
    return this.el('page')
  }

  get directory() {
    return new DirectoryPage(this)
  }
}

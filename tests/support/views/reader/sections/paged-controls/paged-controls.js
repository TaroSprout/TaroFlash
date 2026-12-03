import ReaderControlsComponent from '@/views/reader/controls.vue'
import { OverlayLayer } from '@/overlay'
import { Section } from '@tests/support/vtu/section'
import { PAGED_CONTROLS } from './selectors.js'

export class PagedControls extends Section {
  static map = PAGED_CONTROLS
  static component = ReaderControlsComponent

  get toggle() {
    return this.el('toggle')
  }

  get skip_back() {
    return this.el('skip-back')
  }

  get skip_forward() {
    return this.el('skip-forward')
  }

  get settings() {
    return this.el('settings')
  }

  get layer() {
    return this.child(OverlayLayer)
  }
}

import PerfOverlayComponent from '@/components/dev/perf-overlay.vue'
import { Section } from '@tests/support/vtu/section'
import { PERF_OVERLAY } from './selectors.js'

export class PerfOverlay extends Section {
  static map = PERF_OVERLAY
  static component = PerfOverlayComponent

  get expand() {
    return this.el('expand')
  }

  get panel() {
    return this.el('panel')
  }

  get collapse() {
    return this.el('collapse')
  }

  get framerate() {
    return this.el('framerate')
  }

  get elements() {
    return this.el('elements')
  }

  get rows() {
    return this.panel.findAll(':scope > div')
  }
}

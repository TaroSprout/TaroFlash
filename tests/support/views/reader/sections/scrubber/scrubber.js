import ScrubberComponent from '@/views/reader/scrubber.vue'
import { Section } from '@tests/support/vtu/section'
import { SCRUBBER } from './selectors.js'

class ScrubberLabels extends Section {
  static map = SCRUBBER
  static rootless = true

  get current() {
    return this.el('current')
  }

  get duration() {
    return this.el('duration')
  }
}

export class Scrubber extends Section {
  static map = SCRUBBER
  static component = ScrubberComponent

  get current() {
    return this.el('current')
  }

  get duration() {
    return this.el('duration')
  }

  get track() {
    return this.el('track')
  }

  get fill() {
    return this.el('fill')
  }

  get thumb() {
    return this.el('thumb')
  }

  get labels() {
    return this.el('labels')
  }

  get stacked() {
    return new ScrubberLabels(() => this.labels)
  }
}

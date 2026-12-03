import PresetHeaderComponent from '@/views/deck-settings/tab-review-pacing/preset-header.vue'
import { Section } from '@tests/support/vtu/section'
import { PRESET_HEADER } from './selectors.js'

export class PresetHeader extends Section {
  static map = PRESET_HEADER
  static component = PresetHeaderComponent

  get row() {
    return this.el('row')
  }

  get title() {
    return this.el('title')
  }

  get controls() {
    return this.el('controls')
  }

  get reset_all() {
    return this.el('reset-all')
  }

  get subheading() {
    return this.el('subheading')
  }

  get reset_all_label() {
    return this.reset_all.find('.btn-label')
  }
}

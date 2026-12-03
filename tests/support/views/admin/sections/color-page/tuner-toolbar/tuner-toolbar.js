import TunerToolbarComponent from '@/views/admin/color-page/tuner-toolbar.vue'
import { Section } from '@tests/support/vtu/section'
import { TUNER_TOOLBAR } from './selectors.js'

export class TunerToolbar extends Section {
  static map = TUNER_TOOLBAR
  static component = TunerToolbarComponent

  get #body() {
    return new TunerToolbar(null, { from_body: true, rootless: true })
  }

  get undo() {
    return this.el('undo')
  }

  get redo() {
    return this.el('redo')
  }

  get reset_all() {
    return this.el('reset-all')
  }

  get export_anchor() {
    return this.el('export-anchor')
  }

  get export() {
    return this.el('export')
  }

  get export_panel() {
    return this.#body.el('export-panel')
  }

  get export_text() {
    return this.#body.el('export-text')
  }
}

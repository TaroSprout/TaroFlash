import SourcePanelComponent from '@/views/deck/card-import/source-panel.vue'
import { Section } from '@tests/support/vtu/section'
import { SOURCE_PANEL } from './selectors.js'

export class SourcePanel extends Section {
  static map = SOURCE_PANEL
  static component = SourcePanelComponent

  get choice() {
    return this.el('choice')
  }

  get file_chip() {
    return this.el('file-chip')
  }

  get clear_file() {
    return this.el('clear-file')
  }

  get text_input() {
    return this.el('text')
  }

  get skipped_notice() {
    return this.el('skipped-notice')
  }

  get option_group() {
    return this.child({ name: 'UiOptionGroup' })
  }

  get drop_zone() {
    return this.child({ name: 'DropZone' })
  }
}

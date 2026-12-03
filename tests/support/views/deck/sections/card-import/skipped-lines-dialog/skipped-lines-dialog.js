import SkippedLinesDialogComponent from '@/views/deck/card-import/skipped-lines-dialog.vue'
import { Section } from '@tests/support/vtu/section'
import { DialogCard } from '@tests/support/components/layout-kit/dialog-card/dialog-card.js'
import { ScrollRegion } from '@tests/support/components/layout-kit/scroll-region/scroll-region.js'
import { SKIPPED_LINE, SKIPPED_LINES_DIALOG } from './selectors.js'

export class SkippedLine extends Section {
  static map = SKIPPED_LINE

  get line_number() {
    return this.el('line-number')
  }

  get line_text() {
    return this.el('line-text')
  }
}

export class SkippedLinesDialog extends Section {
  static map = SKIPPED_LINES_DIALOG
  static component = SkippedLinesDialogComponent

  get list() {
    return this.el('list')
  }

  get lines() {
    return this.all('line')
  }

  get line_entries() {
    return this.each('line', SkippedLine)
  }

  get dialog_card() {
    return new DialogCard(this, { rootless: true })
  }

  get scroll_region() {
    return new ScrollRegion(() => this.list, { rootless: true })
  }
}

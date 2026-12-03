import BulkActionsBarComponent from '@/views/study-session/session-summary/bulk-actions-bar.vue'
import { Section } from '@tests/support/vtu/section'
import { Tooltip } from '@tests/support/components/ui-kit/tooltip/tooltip.js'
import { BULK_ACTIONS_BAR } from './selectors.js'

export class BulkActionsBar extends Section {
  static map = BULK_ACTIONS_BAR
  static component = BulkActionsBarComponent

  get bar() {
    return this.el('bulk-actions')
  }

  get select_all() {
    return this.el('bulk-actions-select-all')
  }

  get move() {
    return this.el('bulk-actions-move')
  }

  get delete() {
    return this.el('bulk-actions-delete')
  }

  get retired_cancel() {
    return this.root.find('[data-testid="session-summary__bulk-actions-cancel"]')
  }

  get retired_count() {
    return this.root.find('[data-testid="session-summary__bulk-actions-count"]')
  }

  get tooltip() {
    return Tooltip.shown()
  }
}

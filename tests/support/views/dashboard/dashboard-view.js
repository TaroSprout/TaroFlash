import DashboardIndex from '@/views/dashboard/index.vue'
import { Section } from '@tests/support/vtu/section'
import { View } from '@tests/support/vtu/view'
import { DASHBOARD } from './selectors.js'

export class DashboardContent extends Section {
  static map = DASHBOARD
}

export class DashboardView extends View {
  static map = DASHBOARD
  static component = DashboardIndex
  static rootless = true

  get content() {
    return new DashboardContent(this)
  }

  get actions_panel() {
    return this.child({ name: 'DashboardActionsPanel' })
  }

  get review_inbox() {
    return this.child({ name: 'ReviewInbox' })
  }

  get sections() {
    return this.children({ name: 'DashboardSection' })
  }

  get sort_options() {
    return this.child({ name: 'DeckGridSortOptions' })
  }

  get deck_grid() {
    return this.child({ name: 'DeckGrid' })
  }

  get audio_reader_section() {
    return this.child({ name: 'AudioReaderSection' })
  }
}

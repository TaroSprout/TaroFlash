import Admin from '@/views/admin/index.vue'
import { View } from '@tests/support/vtu/view'
import { ADMIN } from './selectors.js'

export class AdminView extends View {
  static map = ADMIN
  static component = Admin

  get paged_window() {
    return this.child({ name: 'PagedWindow' })
  }
}

import CapabilitiesPageComponent from '@/views/admin/capabilities-page/index.vue'
import { Section } from '@tests/support/vtu/section'
import { CAPABILITIES_PAGE } from './selectors.js'

export class CapabilitiesPage extends Section {
  static map = CAPABILITIES_PAGE
  static component = CapabilitiesPageComponent

  get row() {
    return this.child({ name: 'CapabilityRow' })
  }

  get rows() {
    return this.children({ name: 'CapabilityRow' })
  }
}

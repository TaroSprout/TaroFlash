import RoleSpecimenComponent from '@/views/admin/color-page/role-specimen.vue'
import { Section } from '@tests/support/vtu/section'
import { ROLE_SPECIMEN } from './selectors.js'

export class RoleSpecimen extends Section {
  static map = ROLE_SPECIMEN
  static component = RoleSpecimenComponent

  get regions() {
    return this.all('region')
  }

  get region_badge() {
    return new RoleSpecimen(null, { from_body: true, rootless: true }).el('region-badge')
  }
}

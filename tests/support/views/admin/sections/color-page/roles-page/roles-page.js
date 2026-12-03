import RolesPageComponent from '@/views/admin/color-page/roles-page.vue'
import { Section } from '@tests/support/vtu/section'
import { RoleSpecimen } from '../role-specimen/role-specimen.js'
import { ROLES_PAGE } from './selectors.js'

export class RolesPage extends Section {
  static map = ROLES_PAGE
  static component = RolesPageComponent

  get specimens() {
    return RoleSpecimen.every(this)
  }

  get regions() {
    return new RoleSpecimen(this, { rootless: true }).regions
  }
}

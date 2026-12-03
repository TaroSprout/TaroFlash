import TabDangerZoneComponent from '@/views/settings/tab-danger-zone/index.vue'
import { Section } from '@tests/support/vtu/section'
import { DangerDeleteAccountButton } from '../danger-delete-account-button/danger-delete-account-button.js'
import { TAB_DANGER_ZONE } from './selectors.js'

export class TabDangerZone extends Section {
  static map = TAB_DANGER_ZONE
  static component = TabDangerZoneComponent

  get delete_account_button() {
    return new DangerDeleteAccountButton(this)
  }
}

import TabDangerZoneComponent from '@/views/deck-settings/tab-danger-zone/index.vue'
import { Section } from '@tests/support/vtu/section'
import { DangerDeleteButton } from '../danger-delete-button/danger-delete-button.js'
import { DangerResetButton } from '../danger-reset-button/danger-reset-button.js'
import { TAB_DANGER_ZONE } from './selectors.js'

export class TabDangerZone extends Section {
  static map = TAB_DANGER_ZONE
  static component = TabDangerZoneComponent

  get delete_button() {
    return new DangerDeleteButton(this)
  }

  get reset_button() {
    return new DangerResetButton(this)
  }
}

import DropZoneComponent from '@/views/deck/card-import/drop-zone.vue'
import { Section } from '@tests/support/vtu/section'
import { DROP_ZONE } from './selectors.js'

export class DropZone extends Section {
  static map = DROP_ZONE
  static component = DropZoneComponent

  get input() {
    return this.el('input')
  }

  get error() {
    return this.el('error')
  }

  get dismiss_error() {
    return this.el('dismiss-error')
  }

  get browse() {
    return this.el('browse')
  }
}

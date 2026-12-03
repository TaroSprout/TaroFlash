import { Section } from '@tests/support/vtu/section'
import { SLOT_PROBE } from './selectors.js'

export class SlotProbe extends Section {
  static map = SLOT_PROBE

  static in(scope, block, options = {}) {
    return new SlotProbe(scope, { ...options, block })
  }
}

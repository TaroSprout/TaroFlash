import { Section } from '@tests/support/vtu/section'
import { SLOT_PROBE } from './selectors.js'

export class SlotProbe extends Section {
  static map = SLOT_PROBE

  static in(scope, block, options = {}) {
    return new SlotProbe(scope, { ...options, block })
  }

  static prefixed(scope, prefix, options = {}) {
    const root = new SlotProbe(scope, { ...options, block: prefix, rootless: true }).root
    if (!root.exists()) return []

    return root.findAll(`[data-testid^="${prefix}"]`)
  }
}

import PortaledPanelComponent from '@/components/dock/portaled-panel.vue'
import { Section } from '@tests/support/vtu/section'
import { PORTALED_PANEL } from './selectors.js'

export class PortaledPanel extends Section {
  static map = PORTALED_PANEL
  static component = PortaledPanelComponent
  static from_body = true

  static named(name) {
    return new PortaledPanel(null, { block: `${PORTALED_PANEL.block}-${name}` })
  }
}

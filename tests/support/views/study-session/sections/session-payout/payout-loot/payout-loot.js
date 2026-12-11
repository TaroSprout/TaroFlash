import PayoutLootComponent from '@/views/study-session/session-payout/payout-loot.vue'
import { PowerupCard } from '@/components/items'
import { Section } from '@tests/support/vtu/section'
import { PAYOUT_LOOT } from './selectors.js'

export class PayoutLoot extends Section {
  static map = PAYOUT_LOOT
  static component = PayoutLootComponent

  get section() {
    return this.el('loot-section')
  }

  get heading() {
    return this.el('loot-heading')
  }

  get grid() {
    return this.el('loot')
  }

  get items() {
    return this.all('loot-item')
  }

  get counts() {
    return this.all('loot-count')
  }

  get cards() {
    return this.root.findAllComponents(PowerupCard)
  }
}

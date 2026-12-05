import PowerupCardComponent from '@/components/items/powerup-card/index.vue'
import { Section } from '@tests/support/vtu/section'
import { POWERUP_CARD } from './selectors.js'

export class PowerupCard extends Section {
  static map = POWERUP_CARD
  static component = PowerupCardComponent

  get face() {
    return this.root
  }

  get panel() {
    return this.el('panel')
  }

  get suns() {
    return this.all('sun')
  }

  get icons() {
    return this.all('icon')
  }
}

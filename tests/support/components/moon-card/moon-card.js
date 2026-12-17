import MoonCardComponent from '@/components/moon-card/index.vue'
import { Section } from '@tests/support/vtu/section'
import { MOON_CARD } from './selectors.js'

export class MoonCard extends Section {
  static map = MOON_CARD
  static component = MoonCardComponent

  get face() {
    return this.root
  }

  get art() {
    return this.el('art')
  }

  get sky() {
    return this.art.find('rect')
  }

  get hills() {
    return this.el('hills')
  }

  get hill_layers() {
    return this.hills.findAll('path')
  }

  get phases() {
    return this.all('phase')
  }

  get active_disc() {
    return this.root.find('[data-active="true"] circle')
  }

  disc(phase) {
    return phase.find('circle')
  }

  get name() {
    return this.el('name')
  }
}

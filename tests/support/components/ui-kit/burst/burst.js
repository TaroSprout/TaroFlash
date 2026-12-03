import UiBurst from '@/components/ui-kit/burst.vue'
import { Section } from '@tests/support/vtu/section'
import { BURST } from './selectors.js'

export class Burst extends Section {
  static map = BURST
  static component = UiBurst

  get spokes() {
    return this.root.findAll('.spoke')
  }
}

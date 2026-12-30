import TallyComponent from '@/game/components/tally.vue'
import { Section } from '@tests/support/vtu/section'
import { TALLY } from './selectors.js'

export class Tally extends Section {
  static map = TALLY
  static component = TallyComponent
}

import PouchComponent from '@/game/components/pouch/index.vue'
import { Section } from '@tests/support/vtu/section'
import { POUCH } from './selectors.js'

export class Pouch extends Section {
  static map = POUCH
  static component = PouchComponent
}

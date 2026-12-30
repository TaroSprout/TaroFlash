import GameControlsComponent from '@/game/controls.vue'
import { Section } from '@tests/support/vtu/section'
import { Pouch } from '../components/pouch/pouch'
import { GAME_CONTROLS } from './selectors.js'

export class GameControls extends Section {
  static map = GAME_CONTROLS
  static component = GameControlsComponent

  get pouch_place() {
    return this.el('pouch')
  }

  get pouch() {
    return new Pouch(this)
  }
}

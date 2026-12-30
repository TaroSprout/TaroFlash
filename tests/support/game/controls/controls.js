import GameControlsComponent from '@/game/controls.vue'
import { Section } from '@tests/support/vtu/section'
import { DealerBubble } from '../components/dealer-bubble/dealer-bubble'
import { InkedButton } from '../components/inked-button/inked-button'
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

  get line_place() {
    return this.el('line')
  }

  get bubble() {
    return new DealerBubble(this)
  }

  get action_place() {
    return this.el('action')
  }

  get action() {
    return new InkedButton(this)
  }
}

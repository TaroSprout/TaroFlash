import GameComponent from '@/game/game.vue'
import { Section } from '@tests/support/vtu/section'
import { Cloth } from './components/cloth/cloth'
import { GameControls } from './controls/controls'
import { GAME } from './selectors.js'
import { GameStage } from './stage/stage'

export class Game extends Section {
  static map = GAME
  static component = GameComponent

  get layers() {
    return Array.from(this.root.element.children, ({ dataset }) => dataset.testid)
  }

  get cloth() {
    return new Cloth(this)
  }

  get stage() {
    return new GameStage(this)
  }

  get controls() {
    return new GameControls(this)
  }
}

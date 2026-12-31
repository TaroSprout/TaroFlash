import GameFixturesComponent from '@/game/fixtures.vue'
import { Section } from '@tests/support/vtu/section'
import { Count } from '../components/count/count'
import { Pouch } from '../components/pouch/pouch'
import { GAME_FIXTURES } from './selectors.js'

export class GameFixtures extends Section {
  static map = GAME_FIXTURES
  static component = GameFixturesComponent

  get pouch_place() {
    return this.el('pouch')
  }

  get pouch() {
    return new Pouch(this)
  }

  get count_places() {
    return this.all('count')
  }

  get counts() {
    return Count.every(this)
  }
}

import { Section } from '@tests/support/vtu/section'
import { HAND_TILE, SESSION_HAND } from './selectors.js'

export class HandTile extends Section {
  static map = HAND_TILE

  get card() {
    return this.root.find('[data-testid="card"]')
  }

  get cover() {
    return this.root.find('[data-testid="card-cover"]')
  }
}

export class SessionHand extends Section {
  static map = SESSION_HAND

  get grid() {
    return this.el('grid')
  }

  get tiles() {
    return HandTile.every(this)
  }
}

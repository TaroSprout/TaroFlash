import SessionHandComponent from '@/views/study-session/session-hand/index.vue'
import { Section } from '@tests/support/vtu/section'
import { HAND_LOADOUT, HAND_POUCH_LIST, HAND_TILE, SESSION_HAND } from './selectors.js'

export class HandTile extends Section {
  static map = HAND_TILE

  get card() {
    return this.root.find('[data-testid="card"]')
  }

  get cover() {
    return this.root.find('[data-testid="card-cover"]')
  }

  get stats() {
    return this.el('stats')
  }

  get battery() {
    return this.el('battery')
  }

  get torch() {
    return this.el('torch')
  }

  get recall() {
    return this.el('recall')
  }

  get difficulty() {
    return this.el('difficulty')
  }

  get new_mark() {
    return this.el('new')
  }

  get overdue() {
    return this.el('overdue')
  }
}

export class HandLoadout extends Section {
  static map = HAND_LOADOUT

  get slots() {
    return this.all('slot')
  }

  get cards() {
    return this.all('card')
  }

  get empties() {
    return this.all('empty')
  }
}

export class HandPouchList extends Section {
  static map = HAND_POUCH_LIST

  get cards() {
    return this.all('card')
  }

  get faces() {
    return this.all('face')
  }

  get counts() {
    return this.all('count')
  }

  get full() {
    return this.el('full')
  }
}

export class SessionHand extends Section {
  static map = SESSION_HAND
  static component = SessionHandComponent

  get lane() {
    return this.el('lane')
  }

  get scroller() {
    return this.el('scroller')
  }

  get grid() {
    return this.el('grid')
  }

  get tiles() {
    return HandTile.every(this)
  }

  get loadout() {
    return new HandLoadout(this)
  }

  get pouch_list() {
    return new HandPouchList(this)
  }
}

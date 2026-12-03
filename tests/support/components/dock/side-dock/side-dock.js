import SideDockComponent from '@/components/dock/side-dock.vue'
import { Section } from '@tests/support/vtu/section'
import { Button } from '@tests/support/components/ui-kit/button/button.js'
import { DockKey } from '../dock-key/dock-key.js'
import { SIDE_DOCK, SIDE_DOCK_GROUP } from './selectors.js'

const PHONE_SLOT_CONTENT = '[data-testid="phone-slot-content"]'

export class SideDockGroup extends Section {
  static map = SIDE_DOCK_GROUP

  get back_key() {
    return this.el('back-key')
  }

  get slots() {
    return this.all('slot')
  }

  get keys() {
    return DockKey.every(this)
  }

  get more() {
    return new DockKey(this).more
  }
}

export class SideDock extends Section {
  static map = SIDE_DOCK
  static component = SideDockComponent

  get rail() {
    return this.el('rail')
  }

  get head() {
    return this.el('head')
  }

  get phone() {
    return this.el('phone')
  }

  get top_pill() {
    return this.el('top-pill')
  }

  get top() {
    return this.el('top')
  }

  get back_key() {
    return this.el('back-key')
  }

  get back_key_button() {
    return new Button(() => this.back_key)
  }

  get foot_pill() {
    return this.el('foot-pill')
  }

  get foot() {
    return this.el('foot')
  }

  get slots() {
    return this.all('slot')
  }

  get top_group() {
    return new SideDockGroup(() => this.top)
  }

  get foot_group() {
    return new SideDockGroup(() => this.foot)
  }

  get keys() {
    return DockKey.every(this)
  }

  get slot_content() {
    return this.root.find(PHONE_SLOT_CONTENT)
  }

  get phone_slot_content() {
    const phone = this.phone
    if (!phone.exists()) return phone

    return phone.find(PHONE_SLOT_CONTENT)
  }
}

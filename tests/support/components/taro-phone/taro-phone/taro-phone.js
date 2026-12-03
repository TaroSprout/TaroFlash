import TaroPhoneComponent from '@/components/taro-phone/index.vue'
import { Section } from '@tests/support/vtu/section'
import { AnchoredPopover } from '@tests/support/components/layout-kit/anchored-popover/anchored-popover.js'
import { TaroPhoneBase } from '../taro-phone-base/taro-phone-base.js'
import { TaroPhoneSm } from '../taro-phone-sm/taro-phone-sm.js'
import { PHONE_STAGE, TARO_PHONE } from './selectors.js'

export class PhoneStage extends Section {
  static map = PHONE_STAGE
  static from_body = true
}

export class TaroPhone extends Section {
  static map = TARO_PHONE
  static component = TaroPhoneComponent

  get base() {
    return new TaroPhoneBase(null, { from_body: true })
  }

  get small() {
    return new TaroPhoneSm(null, { from_body: true })
  }

  get stage() {
    return new PhoneStage(null).root
  }

  get popover() {
    return new AnchoredPopover(null).root
  }
}

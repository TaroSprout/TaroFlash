import TaroPhoneSmComponent from '@/components/taro-phone/taro-phone-sm.vue'
import { Section } from '@tests/support/vtu/section'
import { TARO_PHONE_SM } from './selectors.js'

export class TaroPhoneSm extends Section {
  static map = TARO_PHONE_SM
  static component = TaroPhoneSmComponent

  get screen() {
    return this.el('screen')
  }

  get home_button() {
    return this.el('home-button')
  }
}

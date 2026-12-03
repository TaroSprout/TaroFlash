import TaroPhoneBaseComponent from '@/components/taro-phone/taro-phone-base.vue'
import AppLauncherComponent from '@/components/taro-phone/app-launcher.vue'
import { Section } from '@tests/support/vtu/section'
import { TARO_PHONE_BASE } from './selectors.js'

export class TaroPhoneBase extends Section {
  static map = TARO_PHONE_BASE
  static component = TaroPhoneBaseComponent

  get body() {
    return this.el('body')
  }

  get close() {
    return this.el('close')
  }

  get screen() {
    return this.el('screen')
  }

  get launcher() {
    return this.child(AppLauncherComponent)
  }
}

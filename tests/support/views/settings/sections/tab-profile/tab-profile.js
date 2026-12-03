import TabProfileComponent from '@/views/settings/tab-profile/index.vue'
import UiThemePicker from '@/components/ui-kit/theme-picker.vue'
import UiPatternPicker from '@/components/ui-kit/pattern-picker.vue'
import { MemberBadge } from '@/components/member'
import { Section } from '@tests/support/vtu/section'
import { TAB_PROFILE } from './selectors.js'

export class TabProfile extends Section {
  static map = TAB_PROFILE
  static component = TabProfileComponent

  get preview() {
    return this.el('preview')
  }

  get design() {
    return this.el('design')
  }

  get member_badge() {
    return this.child(MemberBadge)
  }

  get name_field() {
    return this.root.findAll('input')[0]
  }

  get bio_field() {
    return this.root.find('textarea')
  }

  get theme_picker() {
    return this.child(UiThemePicker)
  }

  get pattern_picker() {
    return this.child(UiPatternPicker)
  }
}

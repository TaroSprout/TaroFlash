import AvatarPickerModalComponent from '@/components/member/avatar-picker-modal.vue'
import AvatarImageComponent from '@/components/member/avatar-image.vue'
import DialogCardHeaderComponent from '@/components/layout-kit/dialog-card/dialog-card-header.vue'
import DialogCardBodyComponent from '@/components/layout-kit/dialog-card/dialog-card-body.vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import { Section } from '@tests/support/vtu/section'
import { AVATAR_PICKER_MODAL, AVATAR_PICKER_OPTION } from './selectors.js'

export class AvatarPickerOption extends Section {
  static map = AVATAR_PICKER_OPTION

  get skeleton() {
    return this.root.find('[data-testid="avatar-picker-modal__skeleton"]')
  }

  get avatar_image() {
    return this.child(AvatarImageComponent)
  }

  get tick() {
    return this.child(UiIcon)
  }
}

export class AvatarPickerModal extends Section {
  static map = AVATAR_PICKER_MODAL
  static component = AvatarPickerModalComponent

  get header() {
    return this.child(DialogCardHeaderComponent)
  }

  get body() {
    return this.child(DialogCardBodyComponent)
  }

  get grid() {
    return this.el('grid')
  }

  option(key) {
    return this.keyed('option-', key)
  }

  option_section(key) {
    return new AvatarPickerOption(this, { block: this.keyed_testid('option-', key) })
  }

  get options() {
    return this.root.findAll(`[data-testid^="${this.block}__option-"]`)
  }
}

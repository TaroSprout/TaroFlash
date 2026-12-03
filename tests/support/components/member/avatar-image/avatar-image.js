import AvatarImageComponent from '@/components/member/avatar-image.vue'
import { Section } from '@tests/support/vtu/section'
import { AVATAR_IMAGE, AVATAR_IMAGE_STUB } from './selectors.js'

export class AvatarImageStub extends Section {
  static map = AVATAR_IMAGE_STUB
}

export class AvatarImage extends Section {
  static map = AVATAR_IMAGE
  static component = AvatarImageComponent

  get placeholder() {
    return this.el('placeholder')
  }

  get image() {
    return this.el('img')
  }

  get img() {
    return this.root.find('img')
  }
}

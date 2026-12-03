import MemberPolaroidComponent from '@/components/member/member-polaroid.vue'
import AvatarImageComponent from '@/components/member/avatar-image.vue'
import UiIcon from '@/components/ui-kit/icon.vue'
import { Section } from '@tests/support/vtu/section'
import { AvatarImage, AvatarImageStub } from '../avatar-image/avatar-image.js'
import {
  MEMBER_POLAROID,
  MEMBER_POLAROID_FRAME,
  MEMBER_POLAROID_PHOTO,
  PHOTO_SLOT_PROBE
} from './selectors.js'

export class PhotoSlotProbe extends Section {
  static map = PHOTO_SLOT_PROBE
}

export class MemberPolaroidFrame extends Section {
  static map = MEMBER_POLAROID_FRAME

  get clip() {
    return this.child(UiIcon)
  }
}

export class MemberPolaroidPhoto extends Section {
  static map = MEMBER_POLAROID_PHOTO

  get avatar_image_stub() {
    return new AvatarImageStub(this).root
  }

  get custom_photo() {
    return new PhotoSlotProbe(this).root
  }
}

export class MemberPolaroid extends Section {
  static map = MEMBER_POLAROID
  static component = MemberPolaroidComponent

  get frame() {
    return this.el('frame')
  }

  get photo() {
    return this.el('photo')
  }

  get frame_section() {
    return new MemberPolaroidFrame(this)
  }

  get photo_section() {
    return new MemberPolaroidPhoto(this)
  }

  get clip() {
    return this.child(UiIcon)
  }

  get custom_photo() {
    return new PhotoSlotProbe(this).root
  }

  get avatar_image() {
    return this.child(AvatarImageComponent)
  }

  get avatar_image_stub() {
    return new AvatarImageStub(this).root
  }

  get avatar() {
    return new AvatarImage(this)
  }
}

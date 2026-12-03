import MemberBadgeComponent from '@/components/member/member-badge.vue'
import AvatarImageComponent from '@/components/member/avatar-image.vue'
import { Section } from '@tests/support/vtu/section'
import { AvatarImage, AvatarImageStub } from '../avatar-image/avatar-image.js'
import { MEMBER_BADGE } from './selectors.js'

export class MemberBadge extends Section {
  static map = MEMBER_BADGE
  static component = MemberBadgeComponent

  get avatar_slot() {
    return this.el('avatar')
  }

  get avatar_edit() {
    return this.el('avatar-edit')
  }

  get info() {
    return this.el('info')
  }

  get name() {
    return this.el('name')
  }

  get description() {
    return this.el('description')
  }

  get tappable() {
    return this.child({ name: 'UiTappable' })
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

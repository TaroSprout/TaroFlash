import MemberCardComponent from '@/components/member/member-card.vue'
import AvatarImageComponent from '@/components/member/avatar-image.vue'
import { Section } from '@tests/support/vtu/section'
import { AvatarImage, AvatarImageStub } from '../avatar-image/avatar-image.js'
import { MEMBER_CARD } from './selectors.js'

export class MemberCard extends Section {
  static map = MEMBER_CARD
  static component = MemberCardComponent

  get header() {
    return this.el('header')
  }

  get name() {
    return this.el('name')
  }

  get body() {
    return this.el('body')
  }

  get avatar_edit() {
    return this.el('avatar-edit')
  }

  get comment() {
    return this.el('comment')
  }

  get registration() {
    return this.el('registration')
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

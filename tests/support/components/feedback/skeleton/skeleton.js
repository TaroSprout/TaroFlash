import FeedbackSkeletonComponent from '@/components/feedback/skeleton.vue'
import AvatarImage from '@/components/member/avatar-image.vue'
import MemberPolaroid from '@/components/member/member-polaroid.vue'
import { Section } from '@tests/support/vtu/section'
import { MemberPolaroid as MemberPolaroidSection } from '@tests/support/components/member/member-polaroid/member-polaroid.js'
import { FEEDBACK_SKELETON } from './selectors.js'

export class FeedbackSkeletonPhotoSlot extends Section {
  static map = FEEDBACK_SKELETON

  get placeholder() {
    return this.el('photo')
  }

  get avatar_image() {
    return this.child(AvatarImage)
  }

  get shimmer() {
    return this.root.find('.shimmer')
  }

  get image() {
    return this.root.find('img')
  }
}

export class FeedbackSkeletonPolaroid extends MemberPolaroidSection {
  get photo_slot() {
    return new FeedbackSkeletonPhotoSlot(() => this.photo)
  }
}

export class FeedbackSkeleton extends Section {
  static map = FEEDBACK_SKELETON
  static component = FeedbackSkeletonComponent

  get items() {
    return this.all('item')
  }

  get polaroid_roots() {
    return this.all('polaroid')
  }

  get contents() {
    return this.all('content')
  }

  get vote_wraps() {
    return this.all('vote-wrap')
  }

  get polaroid() {
    return this.child(MemberPolaroid)
  }

  get polaroids() {
    return this.children(MemberPolaroid)
  }

  get member_polaroid() {
    return new FeedbackSkeletonPolaroid(this, { rootless: true })
  }
}

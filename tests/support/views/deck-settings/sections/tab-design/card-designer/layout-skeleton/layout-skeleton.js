import LayoutSkeletonComponent from '@/views/deck-settings/tab-design/card-designer/layout-skeleton.vue'
import { Section } from '@tests/support/vtu/section'
import { LAYOUT_SKELETON } from './selectors.js'

export class LayoutSkeleton extends Section {
  static map = LAYOUT_SKELETON
  static component = LayoutSkeletonComponent

  get text() {
    return this.el('text')
  }

  get image() {
    return this.el('image')
  }
}

import ControlsSkeletonComponent from '@/views/reader/controls-skeleton.vue'
import { Section } from '@tests/support/vtu/section'
import { CONTROLS_SKELETON } from './selectors.js'

export class ControlsSkeleton extends Section {
  static map = CONTROLS_SKELETON
  static component = ControlsSkeletonComponent

  get times() {
    return this.all('time')
  }

  get labels() {
    return this.el('labels')
  }
}

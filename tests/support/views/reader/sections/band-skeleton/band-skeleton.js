import BandSkeletonComponent from '@/views/reader/band-skeleton.vue'
import { Section } from '@tests/support/vtu/section'
import { BAND_SKELETON } from './selectors.js'

export class BandSkeleton extends Section {
  static map = BAND_SKELETON
  static component = BandSkeletonComponent

  get lines() {
    return this.all('line')
  }
}

import ReaderSkeletonComponent from '@/views/reader/skeleton.vue'
import { Section } from '@tests/support/vtu/section'
import { BandSkeleton } from '../band-skeleton/band-skeleton.js'
import { ControlsSkeleton } from '../controls-skeleton/controls-skeleton.js'
import { PageSkeleton } from '../page-skeleton/page-skeleton.js'
import { READER_SKELETON } from './selectors.js'

export class ReaderSkeleton extends Section {
  static map = READER_SKELETON
  static component = ReaderSkeletonComponent

  get spread() {
    return this.el('spread')
  }

  get primary() {
    return this.el('primary')
  }

  get secondary() {
    return this.el('secondary')
  }

  get primary_page() {
    return new PageSkeleton(() => this.primary)
  }

  get primary_band() {
    return new BandSkeleton(() => this.primary)
  }

  get controls() {
    return new ControlsSkeleton(this)
  }
}

import DashboardSkeletonComponent from '@/views/dashboard/skeleton.vue'
import { Section } from '@tests/support/vtu/section'
import { AudioReaderSection } from '../audio-reader-section/audio-reader-section.js'
import { DashboardSection } from '../dashboard-section/dashboard-section.js'
import { DashboardTipCardSkeletonCard } from '../tip-card/skeleton/skeleton.js'
import { DASHBOARD_SKELETON, DECK_GRID_SORT_OPTIONS_SKELETON } from './selectors.js'

export class DeckGridSortOptionsSkeleton extends Section {
  static map = DECK_GRID_SORT_OPTIONS_SKELETON

  get items() {
    return this.all('item')
  }
}

export class DashboardSkeleton extends Section {
  static map = DASHBOARD_SKELETON
  static component = DashboardSkeletonComponent

  get section_labels() {
    return new DashboardSection(this, { rootless: true }).labels
  }

  get sort_options() {
    return new DeckGridSortOptionsSkeleton(this)
  }

  get tip_card() {
    return new DashboardTipCardSkeletonCard(this)
  }

  get audio_reader_section() {
    return new AudioReaderSection(this)
  }
}

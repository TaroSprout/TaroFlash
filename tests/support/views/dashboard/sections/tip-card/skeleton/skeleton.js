import DashboardTipCardSkeletonComponent from '@/views/dashboard/tip-card/skeleton.vue'
import { Section } from '@tests/support/vtu/section'
import { DASHBOARD_TIP_CARD_SKELETON } from './selectors.js'

export class DashboardTipCardSkeletonCard extends Section {
  static map = DASHBOARD_TIP_CARD_SKELETON

  get text_bars() {
    return this.all('text-bar')
  }

  get tape() {
    return this.el('tape')
  }
}

export class DashboardTipCardSkeleton extends Section {
  static map = DASHBOARD_TIP_CARD_SKELETON
  static component = DashboardTipCardSkeletonComponent
  static rootless = true

  get card() {
    return new DashboardTipCardSkeletonCard(this)
  }

  get frame() {
    return this.el('frame')
  }

  get text_bars() {
    return this.all('text-bar')
  }

  get tape() {
    return this.el('tape')
  }
}

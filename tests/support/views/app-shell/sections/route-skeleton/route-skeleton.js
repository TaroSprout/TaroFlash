import RouteSkeletonComponent from '@/views/app-shell/route-skeleton.vue'
import { Skeleton as DashboardSkeleton } from '@/views/dashboard'
import { Skeleton as DeckSkeleton } from '@/views/deck'
import { Skeleton as ReaderSkeleton } from '@/views/reader'
import { Section } from '@tests/support/vtu/section'
import { ROUTE_SKELETON } from './selectors.js'

export class RouteSkeletonFallback extends Section {
  static map = ROUTE_SKELETON
}

export class RouteSkeleton extends Section {
  static map = ROUTE_SKELETON
  static component = RouteSkeletonComponent
  static rootless = true

  get fallback() {
    return new RouteSkeletonFallback(this).root
  }

  get dashboard_skeleton() {
    return this.child(DashboardSkeleton)
  }

  get deck_skeleton() {
    return this.child(DeckSkeleton)
  }

  get reader_skeleton() {
    return this.child(ReaderSkeleton)
  }
}

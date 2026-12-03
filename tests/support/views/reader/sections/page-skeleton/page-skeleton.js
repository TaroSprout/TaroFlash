import PageSkeletonComponent from '@/views/reader/page-skeleton.vue'
import { Section } from '@tests/support/vtu/section'
import { PAGE_SKELETON } from './selectors.js'

export class PageSkeletonParagraph extends Section {
  static map = PAGE_SKELETON
  static rootless = true

  get rows() {
    return this.all('row')
  }
}

export class PageSkeleton extends Section {
  static map = PAGE_SKELETON
  static component = PageSkeletonComponent

  get paragraphs() {
    return this.each('paragraph', PageSkeletonParagraph)
  }

  get rows() {
    return this.all('row')
  }
}

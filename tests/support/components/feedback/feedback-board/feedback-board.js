import FeedbackBoardComponent from '@/components/feedback/feedback-board.vue'
import FeedbackCard from '@/components/feedback/feedback-card.vue'
import FeedbackSkeleton from '@/components/feedback/skeleton.vue'
import AppWindowComponent from '@/components/layout-kit/app-window/index.vue'
import { AppWindow } from '@tests/support/components/layout-kit/app-window/app-window.js'
import { Section } from '@tests/support/vtu/section'
import { FEEDBACK_BOARD, FEEDBACK_BOARD_REGION } from './selectors.js'

export class FeedbackBoardRegion extends Section {
  static map = FEEDBACK_BOARD_REGION

  get submit_button() {
    return this.el('submit-button')
  }
}

export class FeedbackBoard extends Section {
  static map = FEEDBACK_BOARD
  static component = FeedbackBoardComponent

  get body() {
    return this.el('body')
  }

  get list() {
    return this.el('list')
  }

  get intro() {
    return this.el('intro')
  }

  get error() {
    return this.el('error')
  }

  get error_message() {
    return this.el('error-message')
  }

  get retry_button() {
    return this.el('retry-button')
  }

  get empty() {
    return this.el('empty')
  }

  get empty_heading() {
    return this.el('empty-heading')
  }

  get empty_message() {
    return this.el('empty-message')
  }

  get actions() {
    return this.el('actions')
  }

  get submit_button() {
    return this.el('submit-button')
  }

  get app_window() {
    return this.child(AppWindowComponent)
  }

  get window() {
    return new AppWindow(this)
  }

  get window_body() {
    return new FeedbackBoardRegion(() => this.window.body)
  }

  get window_footer() {
    return new FeedbackBoardRegion(() => this.window.footer)
  }

  get card() {
    return this.child(FeedbackCard)
  }

  get cards() {
    return this.children(FeedbackCard)
  }

  get skeleton() {
    return this.child(FeedbackSkeleton)
  }
}

import DashboardActionsPanelSkeletonComponent from '@/views/dashboard/actions-panel/skeleton.vue'
import MemberPolaroidComponent from '@/components/member/member-polaroid.vue'
import { Section } from '@tests/support/vtu/section'
import { MemberPolaroid } from '@tests/support/components/member/member-polaroid/member-polaroid.js'
import { DashboardActionsPanelShell } from '../shell/shell.js'
import { DASHBOARD_ACTIONS_PANEL_SKELETON } from './selectors.js'

export class DashboardActionsPanelSkeletonShell extends Section {
  static map = DASHBOARD_ACTIONS_PANEL_SKELETON

  get polaroid() {
    return this.el('polaroid')
  }
}

export class DashboardActionsPanelSkeleton extends Section {
  static map = DASHBOARD_ACTIONS_PANEL_SKELETON
  static component = DashboardActionsPanelSkeletonComponent
  static rootless = true

  get shell() {
    return new DashboardActionsPanelSkeletonShell(this)
  }

  get panel_shell() {
    return new DashboardActionsPanelShell(this)
  }

  get header_block() {
    return this.el('header-block')
  }

  get polaroid() {
    return this.el('polaroid')
  }

  get photo() {
    return this.el('photo')
  }

  get polaroid_section() {
    return new MemberPolaroid(this, { root: this.testid('polaroid') })
  }

  get polaroid_frame() {
    return new MemberPolaroid(this, { rootless: true }).frame
  }

  get polaroid_photo_slot() {
    return new DashboardActionsPanelSkeleton(
      () => new MemberPolaroid(this, { rootless: true }).photo
    )
  }

  get member_polaroid() {
    return new MemberPolaroid(() => this.root.findComponent(MemberPolaroidComponent), {
      rootless: true
    })
  }
}

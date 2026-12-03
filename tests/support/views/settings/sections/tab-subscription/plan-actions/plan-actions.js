import PlanActionsComponent from '@/views/settings/tab-subscription/plan-actions.vue'
import { Section } from '@tests/support/vtu/section'
import { PLAN_ACTIONS, PLAN_ACTIONS_UPGRADE } from './selectors.js'

class PlanActionsUpgrade extends Section {
  static map = PLAN_ACTIONS_UPGRADE

  get upgrade() {
    return this.el('upgrade')
  }
}

export class PlanActions extends Section {
  static map = PLAN_ACTIONS
  static component = PlanActionsComponent

  get upgrade() {
    return new PlanActionsUpgrade(this).upgrade
  }

  get cancel() {
    return this.el('plan-cancel')
  }

  get resume() {
    return this.el('plan-resume')
  }
}

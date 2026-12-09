import {
  computed,
  inject,
  provide,
  shallowRef,
  type ComputedRef,
  type InjectionKey,
  type ShallowRef
} from 'vue'
import { useDockLane } from '@/layout-context'
import type { DialogCardViewport } from './dialog-card-viewport.ts'

export type DialogCardLane = {
  active: ComputedRef<boolean>
  end_keys: ShallowRef<HTMLElement | null>
}

export type LaneKeyOffset = { top: number; end: number }

export const dialogCardLaneKey: InjectionKey<DialogCardLane> = Symbol('dialog-card.lane')

export function provideDialogCardLane(viewport: ComputedRef<DialogCardViewport>): DialogCardLane {
  const dock_lane = useDockLane()
  const end_keys = shallowRef<HTMLElement | null>(null)
  const active = computed(() => viewport.value === 'mobile' && dock_lane.value === 'os')
  const lane = { active, end_keys }

  provide(dialogCardLaneKey, lane)

  return lane
}

function inactiveLane(): DialogCardLane {
  return { active: computed(() => false), end_keys: shallowRef(null) }
}

export function useDialogCardLane(): DialogCardLane {
  return inject(dialogCardLaneKey, inactiveLane, true)
}

export function laneKeyOffset(host: DOMRect, key: DOMRect, gap: number): LaneKeyOffset {
  return { top: key.top - host.top, end: host.right - (key.left - gap) }
}

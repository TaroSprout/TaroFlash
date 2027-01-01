import { computed, type ComputedRef } from 'vue'
import { useDockGeometry, useDockLane } from '@/layout-context'

export type PouchSlide = { down: number; seconds: number }

const CAMERA_AREA_AT_REST = 84
const AT_REST: PouchSlide = { down: 0, seconds: 0 }

export function usePouchSlide(): ComputedRef<PouchSlide> {
  const { geometry } = useDockGeometry()
  const dock_lane = useDockLane()

  return computed(() => {
    if (!geometry.value || dock_lane.value !== 'os') return AT_REST

    const { box_top, move } = geometry.value

    return { down: Math.max(0, box_top - CAMERA_AREA_AT_REST), seconds: move }
  })
}

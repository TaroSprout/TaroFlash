import { computed, type ComputedRef } from 'vue'
import { useDockLane, useLayoutContext, useSafeInsets, useViewport } from '@/layout-context'

export type TableSpace = { width: number; height: number; sidebar: number; cutout: number }

const CUTOUT_MIN_INSET = 44
const INSET_BELOW_CUTOUT = 11

export function useTableSpace(): ComputedRef<TableSpace | null> {
  const viewport = useViewport()
  const insets = useSafeInsets()
  const dock_lane = useDockLane()
  const { answer } = useLayoutContext()

  const sidebar = computed(() => (dock_lane.value === 'os' ? (insets.value?.right ?? 0) : 0))

  const cutout = computed(() => {
    const top = insets.value?.top ?? 0
    const has_cutout = top >= CUTOUT_MIN_INSET && !answer.value?.has_top_status_bar

    return has_cutout && sidebar.value === 0 ? top - INSET_BELOW_CUTOUT : 0
  })

  return computed(
    () => viewport.value && { ...viewport.value, sidebar: sidebar.value, cutout: cutout.value }
  )
}

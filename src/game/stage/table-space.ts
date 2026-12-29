import { computed, type ComputedRef } from 'vue'
import { useDockLane, useSafeInsets, useViewport } from '@/layout-context'

export type TableSpace = { width: number; height: number; sidebar: number }

export function useTableSpace(): ComputedRef<TableSpace | null> {
  const viewport = useViewport()
  const insets = useSafeInsets()
  const dock_lane = useDockLane()

  const sidebar = computed(() => (dock_lane.value === 'os' ? (insets.value?.right ?? 0) : 0))

  return computed(() => viewport.value && { ...viewport.value, sidebar: sidebar.value })
}

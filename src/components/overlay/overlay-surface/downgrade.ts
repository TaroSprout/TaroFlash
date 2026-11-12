import { ref, type Ref } from 'vue'
import { useMediaQuery } from '@/composables/ui/media-query'
import type { DialogPoint, SurfacePoint } from './props'

export type OverlayDowngrade = {
  data_sheet_at: SurfacePoint | undefined
  is_downgraded: Ref<boolean>
}

const DIALOG_POINTS: readonly SurfacePoint[] = ['dialog-sm', 'dialog-md', 'dialog-lg']

const NEVER_DOWNGRADED: Ref<boolean> = ref(false)

function isDialogPoint(point: SurfacePoint): point is DialogPoint {
  return DIALOG_POINTS.includes(point)
}

function pointVariable(point: SurfacePoint, axis: 'w' | 'h'): string {
  const namespace = isDialogPoint(point) ? 'full-bleed' : 'sheet'

  return `--${namespace}-${point}-${axis}`
}

function pointLength(point: SurfacePoint, axis: 'w' | 'h'): string {
  const name = pointVariable(point, axis)

  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

function pointMedia(point: SurfacePoint): string {
  const width = pointLength(point, 'w')
  const height = pointLength(point, 'h')
  const clauses = [`not all and (min-width: ${width})`]

  if (height) clauses.push(`not all and (min-height: ${height})`)

  return clauses.join(', ')
}

export function useSurfacePoint(point: SurfacePoint): Ref<boolean> {
  const media = pointMedia(point)

  return useMediaQuery(media)
}

export function useOverlayDowngrade(point?: SurfacePoint): OverlayDowngrade {
  if (!point) return { data_sheet_at: undefined, is_downgraded: NEVER_DOWNGRADED }

  return { data_sheet_at: point, is_downgraded: useSurfacePoint(point) }
}

import { computed, ref, toValue, type ComputedRef, type MaybeRefOrGetter, type Ref } from 'vue'
import { useViewport } from '@/layout-context'
import type {
  AnchoredPlacement,
  BasePlacement,
  PlacementOption,
  ResolvedPlacement,
  SheetPoint
} from '../types'
import { sheetPointSize } from './sheet-points'

const NEVER: Ref<boolean> = ref(false)

export function isSheetForm(
  placement: PlacementOption
): placement is Extract<PlacementOption, { sheet_below: SheetPoint }> {
  return typeof placement === 'object' && 'sheet_below' in placement
}

export function basePlacementOf(placement: PlacementOption): BasePlacement {
  return isSheetForm(placement) ? placement.base : placement
}

export function sheetPointOf(placement: PlacementOption): SheetPoint | undefined {
  return isSheetForm(placement) ? placement.sheet_below : undefined
}

export function isFullBleed(placement: PlacementOption): boolean {
  return isSheetForm(placement) && placement.full_bleed === true
}

export function anchoredOf(placement: PlacementOption): AnchoredPlacement | undefined {
  const base = basePlacementOf(placement)

  return base === 'center' ? undefined : base
}

export function useSheetPoint(point: SheetPoint | undefined): Ref<boolean> {
  if (!point) return NEVER

  const viewport = useViewport()
  const { width, height } = sheetPointSize(point)

  return computed(() => {
    if (!viewport.value) return false

    return viewport.value.width < width || (height !== undefined && viewport.value.height < height)
  })
}

export function useSheetFlush(point: SheetPoint | undefined): Ref<boolean> {
  if (!point) return NEVER

  const viewport = useViewport()
  const { width } = sheetPointSize(point)

  return computed(() => !!viewport.value && viewport.value.width < width)
}

export function useResolvedPlacement(
  placement: MaybeRefOrGetter<PlacementOption>
): ComputedRef<ResolvedPlacement> {
  const current = toValue(placement)
  const point = sheetPointOf(current)
  const below_point = useSheetPoint(point)

  return computed(() => {
    if (below_point.value) return 'sheet'

    const current_placement = toValue(placement)

    return basePlacementOf(current_placement) === 'center' ? 'center' : 'anchored'
  })
}

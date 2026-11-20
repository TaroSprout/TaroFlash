import { computed, ref, toValue, type ComputedRef, type MaybeRefOrGetter, type Ref } from 'vue'
import { useViewport, type Viewport } from '@/layout-context'
import type {
  AnchoredPlacement,
  BasePlacement,
  DockedPlacement,
  PlacementOption,
  ResolvedPlacement,
  SheetPoint
} from '../types'
import { sheetPointSize, type SheetPointSize, type SpacingPoint } from './sheet-points'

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

function isDocked(base: BasePlacement): base is DockedPlacement {
  return typeof base === 'object' && 'kind' in base && base.kind === 'docked'
}

export function anchoredOf(placement: PlacementOption): AnchoredPlacement | undefined {
  const base = basePlacementOf(placement)

  if (base === 'center' || isDocked(base)) return undefined

  return base
}

export function dockedOf(placement: PlacementOption): DockedPlacement | undefined {
  const base = basePlacementOf(placement)

  return isDocked(base) ? base : undefined
}

export function isPlaceable(placement: PlacementOption): boolean {
  const docked = dockedOf(placement)

  return !docked || docked.side() !== undefined
}

function baseKind(base: BasePlacement): Exclude<ResolvedPlacement, 'sheet'> {
  if (base === 'center') return 'center'

  return isDocked(base) ? 'docked' : 'anchored'
}

function fitsViewport(viewport: Viewport, { width, height }: SheetPointSize): boolean {
  return viewport.width >= width && (height === undefined || viewport.height >= height)
}

export function useViewportFits(point: SpacingPoint): Ref<boolean> {
  const viewport = useViewport()
  const size = sheetPointSize(point)

  return computed(() => !!viewport.value && fitsViewport(viewport.value, size))
}

export function useSheetPoint(point: SheetPoint | undefined): Ref<boolean> {
  if (!point) return NEVER

  const viewport = useViewport()
  const size = sheetPointSize(point)

  return computed(() => !!viewport.value && !fitsViewport(viewport.value, size))
}

export function useSheetFlush(point: SheetPoint | undefined): Ref<boolean> {
  if (!point) return NEVER

  const viewport = useViewport()
  const { width } = sheetPointSize(point)

  return computed(() => !!viewport.value && !fitsViewport(viewport.value, { width }))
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
    const base = basePlacementOf(current_placement)

    return baseKind(base)
  })
}

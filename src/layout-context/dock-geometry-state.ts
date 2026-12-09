import { computed, type ComputedRef, type ShallowRef } from 'vue'
import type { LayoutMode } from './frame-rule'
import { dockGeometry, type DockGeometry } from './dock-geometry'
import type { Layout, StatusChip } from './context'

export type DockGeometryState = {
  current: DockGeometry | null
  previous: DockGeometry | null
  layout: Layout | null
  layout_mode: LayoutMode | null
  is_bottom_covered: boolean
}

export type DockGeometrySources = {
  layout: ShallowRef<Layout | null>
  status_chip: ShallowRef<StatusChip | null>
  chip_duration: ShallowRef<number>
  is_bottom_covered: ShallowRef<boolean>
}

type GeometryInputs = {
  layout: Layout | null
  chip: StatusChip | null
  duration: number
  is_bottom_covered: boolean
}

type MoveInputs = { layout: Layout; is_bottom_covered: boolean }

function isSameGeometry(previous: DockGeometry, next: DockGeometry): boolean {
  const keys = Object.keys(next) as (keyof DockGeometry)[]

  return keys.every((key) => key === 'move' || previous[key] === next[key])
}

export function createDockGeometry(sources: DockGeometrySources): ComputedRef<DockGeometryState> {
  return computed((last?: DockGeometryState) => {
    const inputs = inputsOf(sources)

    return nextGeometryState(last, inputs)
  })
}

function inputsOf(sources: DockGeometrySources): GeometryInputs {
  return {
    layout: sources.layout.value,
    chip: sources.status_chip.value,
    duration: sources.chip_duration.value,
    is_bottom_covered: sources.is_bottom_covered.value
  }
}

function carriedPrevious(
  last: DockGeometryState | undefined,
  layout_mode: LayoutMode,
  outgoing: DockGeometry | null
): DockGeometry | null {
  const last_mode = last?.layout_mode ?? null

  if (layout_mode === last_mode) return last?.previous ?? null

  return outgoing
}

function withMove(
  geometry: DockGeometry,
  last: DockGeometryState | undefined,
  { layout, is_bottom_covered }: MoveInputs
): DockGeometry {
  const is_chip_move = last?.layout === layout && last.is_bottom_covered === is_bottom_covered

  if (is_chip_move) return geometry

  return { ...geometry, move: 0 }
}

function nextGeometryState(
  last: DockGeometryState | undefined,
  { layout, chip, duration, is_bottom_covered }: GeometryInputs
): DockGeometryState {
  const outgoing = last?.current ?? null

  if (!layout) {
    const last_mode = last?.layout_mode ?? null

    return { current: null, previous: outgoing, layout, layout_mode: last_mode, is_bottom_covered }
  }

  const layout_mode = layout.answer.layout_mode
  const inputs = { layout, layout_mode, is_bottom_covered }

  const geometry = dockGeometry({
    answer: layout.answer,
    insets: layout.measured.insets,
    viewport: layout.measured.viewport,
    status_chip: chip,
    duration,
    is_bottom_covered
  })
  const current = withMove(geometry, last, { layout, is_bottom_covered })

  if (last && outgoing && isSameGeometry(outgoing, current)) return { ...last, ...inputs }

  const previous = carriedPrevious(last, layout_mode, outgoing)

  return { current, previous, ...inputs }
}

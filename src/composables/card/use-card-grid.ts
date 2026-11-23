import { useLayoutContext } from '@/layout-context'
import { computed, toValue, type CSSProperties, type MaybeRefOrGetter } from 'vue'

/** Card render size for the deck grid — Small / Base / Full in the toolbar. */
export type CardGridSize = 'base' | 'md' | 'xl'

const REFERENCE_CARD_WIDTH = 260
const REFERENCE_GAP = 8
// aspect-card is 7 / 8 (width / height), so a cell's height is its width * 8/7.
const CELL_ASPECT = 8 / 7
const CARD_SCALE: Record<CardGridSize, number> = {
  base: 0.65,
  md: 0.85,
  xl: 1
}

const GRID_CLASSES: Record<CardGridAlign, string[]> = {
  center: ['grid', 'justify-center'],
  start: ['grid', 'justify-start']
}

export type CardGridAlign = 'center' | 'start'

export type GridItemPosition = { x: number; y: number }

/**
 * Grid geometry for the deck card grid. Pure arithmetic off the discrete size
 * level — every cell is a uniform, known size, so row pitch and per-card
 * offsets need no DOM measurement and the grid can be window-virtualized.
 */
export function useCardGrid(
  grid_size: MaybeRefOrGetter<CardGridSize>,
  container_width: MaybeRefOrGetter<number> = 0,
  item_count: MaybeRefOrGetter<number> = 0,
  align: MaybeRefOrGetter<CardGridAlign> = 'center'
) {
  const card_scale = computed(() => CARD_SCALE[toValue(grid_size)])
  const cell_width = computed(() => REFERENCE_CARD_WIDTH * card_scale.value)
  const gap = computed(() => REFERENCE_GAP * card_scale.value)
  const row_pitch = computed(() => cell_width.value * CELL_ASPECT + gap.value)

  const columns = computed(() => {
    const width = toValue(container_width)

    if (width <= 0) return 1

    const fitted = Math.floor((width + gap.value) / (cell_width.value + gap.value))

    return Math.max(1, fitted)
  })

  const row_count = computed(() => Math.ceil(toValue(item_count) / columns.value))

  const grid_classes = computed(() => GRID_CLASSES[toValue(align)])

  // Auto-fill grid for non-virtualized callers (the skeleton).
  const grid_style = computed<CSSProperties>(() => ({
    gap: `${gap.value}px`,
    gridTemplateColumns: `repeat(auto-fill, ${cell_width.value}px)`
  }))

  /**
   * Absolute (x, y) px offset of the card at `index`. Every row, including a
   * trailing partial one, shares the same centered left edge.
   */
  function itemPosition(index: number): GridItemPosition {
    const cols = columns.value
    const row = Math.floor(index / cols)
    const col = index % cols

    const full_row_width = cols * cell_width.value + (cols - 1) * gap.value
    const container = toValue(container_width)
    const free_x = Math.max(0, container - full_row_width)
    const offset_x = toValue(align) === 'center' ? free_x / 2 : 0

    return { x: offset_x + col * (cell_width.value + gap.value), y: row * row_pitch.value }
  }

  return {
    cell_width,
    gap,
    columns,
    row_count,
    row_pitch,
    grid_style,
    grid_classes,
    itemPosition
  }
}

export function useCardGridAlign() {
  const { answer } = useLayoutContext()

  return computed<CardGridAlign>(() =>
    answer.value?.layout_mode === 'side-dock' ? 'start' : 'center'
  )
}

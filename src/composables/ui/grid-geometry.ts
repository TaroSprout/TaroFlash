import { computed, ref, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { measureColumn } from '@/layout-context'

const CELL_ASPECT = 8 / 7

type Options = {
  onMeasure?: () => void
}

export function useGridGeometry(
  grid_el: MaybeRefOrGetter<HTMLElement | null | undefined>,
  options: Options = {}
) {
  const columns = ref(1)
  const cell_width = ref(0)
  const cell_height = ref(0)
  const column_gap = ref(0)
  const row_gap = ref(0)
  const measured = ref(false)

  const column_pitch = computed(() => cell_width.value + column_gap.value)
  const row_pitch = computed(() => cell_height.value + row_gap.value)

  const grid = computed(() => toValue(grid_el))
  const width = measureColumn(grid)

  function measure() {
    const el = toValue(grid_el)

    if (!el) return

    const styles = getComputedStyle(el)
    const tracks = styles.gridTemplateColumns.split(/\s+/).filter(Boolean)
    const track_width = parseFloat(tracks[0] ?? '')

    if (!Number.isFinite(track_width)) return

    const first_item = el.firstElementChild
    const item_styles = first_item ? getComputedStyle(first_item) : null
    const item_height = item_styles ? parseFloat(item_styles.height) : NaN

    columns.value = tracks.length
    cell_width.value = track_width
    column_gap.value = parseFloat(styles.columnGap) || 0
    row_gap.value = parseFloat(styles.rowGap) || 0
    cell_height.value = Number.isFinite(item_height) ? item_height : track_width * CELL_ASPECT
    measured.value = true

    options.onMeasure?.()
  }

  watch(width, measure, { flush: 'post', immediate: true })

  return { columns, cell_width, column_gap, row_gap, column_pitch, row_pitch, measured, measure }
}

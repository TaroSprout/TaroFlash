import { computed, watch, type Ref } from 'vue'
import { useWindowVirtualizer, defaultRangeExtractor } from '@tanstack/vue-virtual'

type VirtualGridOptions = {
  count: () => number
  columns: Readonly<Ref<number>>
  row_pitch: Readonly<Ref<number>>
  measured: Readonly<Ref<boolean>>
  scroll_margin: Readonly<Ref<number>>
  overscan: number
  pinned_index?: () => number | null
}

type VirtualGridItem = { index: number; detached: boolean }

function rowItems(
  row_index: number,
  cols: number,
  total: number,
  detached: number | null
): VirtualGridItem[] {
  const start = row_index * cols
  const length = Math.min(cols, total - start)

  return Array.from({ length }, (_, offset) => ({
    index: start + offset,
    detached: row_index === detached
  }))
}

export function useVirtualGrid(opts: VirtualGridOptions) {
  const { count, columns, row_pitch, measured, scroll_margin, overscan, pinned_index } = opts

  const row_count = computed(() => {
    const total = count()

    return Math.ceil(total / columns.value)
  })

  const pinned_row = computed(() => {
    const pinned = pinned_index?.() ?? null

    if (pinned === null) return null

    return Math.floor(pinned / columns.value)
  })

  const virtualizer_options = computed(() => {
    const pinned = pinned_row.value

    return {
      count: measured.value ? row_count.value : 0,
      estimateSize: () => row_pitch.value,
      overscan,
      scrollMargin: scroll_margin.value,
      rangeExtractor: (range: Parameters<typeof defaultRangeExtractor>[0]) => {
        const rows = defaultRangeExtractor(range)

        if (pinned === null) return rows

        if (rows.includes(pinned)) return rows

        return [...rows, pinned].sort((a, b) => a - b)
      }
    }
  })

  const virtualizer = useWindowVirtualizer(virtualizer_options)

  const visible_rows = computed(() => virtualizer.value.getVirtualItems())

  const detached_row = computed(() => {
    const row = pinned_row.value

    if (row === null) return null

    const rest = visible_rows.value.map((r) => r.index).filter((index) => index !== row)

    if (!rest.length) return null
    if (row < rest[0] - 1 || row > rest[rest.length - 1] + 1) return row

    return null
  })

  const flow_first_row = computed(
    () => visible_rows.value.find((row) => row.index !== detached_row.value) ?? null
  )

  const grid_offset = computed(() => {
    const first = flow_first_row.value

    if (!first) return 0

    return first.start - virtualizer.value.options.scrollMargin
  })

  const visible_items = computed(() => {
    const cols = columns.value
    const total = count()
    const detached = detached_row.value

    return visible_rows.value.flatMap((vrow) => rowItems(vrow.index, cols, total, detached))
  })

  watch([columns, row_pitch], () => virtualizer.value.measure())

  return { virtualizer, visible_items, flow_first_row, grid_offset }
}

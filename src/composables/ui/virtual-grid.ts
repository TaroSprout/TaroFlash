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

export function useVirtualGrid(opts: VirtualGridOptions) {
  const { count, columns, row_pitch, measured, scroll_margin, overscan, pinned_index } = opts

  const row_count = computed(() => Math.ceil(count() / columns.value))

  const virtualizer_options = computed(() => ({
    count: measured.value ? row_count.value : 0,
    estimateSize: () => row_pitch.value,
    overscan,
    scrollMargin: scroll_margin.value,
    rangeExtractor: (range: Parameters<typeof defaultRangeExtractor>[0]) => {
      const rows = defaultRangeExtractor(range)
      const pinned = pinned_index?.() ?? null

      if (pinned === null) return rows

      const row = Math.floor(pinned / columns.value)

      if (rows.includes(row)) return rows

      return [...rows, row].sort((a, b) => a - b)
    }
  }))

  const virtualizer = useWindowVirtualizer(virtualizer_options)

  const visible_rows = computed(() => virtualizer.value.getVirtualItems())

  const detached_row = computed(() => {
    const pinned = pinned_index?.() ?? null

    if (pinned === null) return null

    const row = Math.floor(pinned / columns.value)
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
    const items: VirtualGridItem[] = []

    for (const vrow of visible_rows.value) {
      const start = vrow.index * cols

      for (let i = start; i < start + cols && i < total; i++) {
        items.push({ index: i, detached: vrow.index === detached_row.value })
      }
    }

    return items
  })

  watch([columns, row_pitch], () => virtualizer.value.measure())

  return { virtualizer, visible_items, flow_first_row, grid_offset }
}

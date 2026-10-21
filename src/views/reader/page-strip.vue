<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { usePageStrip } from './composables/page-strip'
import { SPREAD_GAP, pageWidth, slotsForSpread } from '@/utils/reader/spread'

type PageStripProps = {
  pageCount: number
  twoPage: boolean
  viewportWidth: number
  // The first word of each spread, in reading order.
  spreadKeys: number[]
  // The word whose spread to show.
  position: number
  // False while the reading spread is still laying out (a load or a re-measure).
  ready?: boolean
}

type PageStripEmits = {
  turn: [key: number]
}

const {
  pageCount,
  twoPage,
  viewportWidth,
  spreadKeys,
  position,
  ready = true
} = defineProps<PageStripProps>()

const emit = defineEmits<PageStripEmits>()

defineSlots<{
  default: (props: { pageIndex: number; primary: boolean }) => unknown
}>()

const scroller = useTemplateRef<HTMLElement>('scroller')

const spread_count = computed(() => spreadKeys.length)
const slot_width = computed(() => pageWidth(viewportWidth, twoPage))

const { virtualizer, displayed_spread, at_rest, snapping } = usePageStrip({
  scroller,
  spread_keys: () => spreadKeys,
  item_size: () => viewportWidth,
  position: () => position,
  ready: () => ready,
  onTurn: (key) => emit('turn', key)
})

defineExpose({ at_rest, snapping })

// Snap points for the shown spread and its neighbours only, so a swipe turns one
// spread. They follow the shown spread, which moves when a turn commits, never the
// scroll offset: points that mount and unmount with the virtualised spreads make
// WebKit re-snap forward each time, walking a fling on to the end of the book.
// Keyed by offset from the shown spread, so the point the browser is snapped to moves
// with its spread when earlier spreads measure in, and WebKit re-snaps to it there.
const snap_points = computed(() => {
  return [-1, 0, 1]
    .map((offset) => ({ offset, spread: displayed_spread.value + offset }))
    .filter(({ spread }) => spread >= 0 && spread < spread_count.value)
})

function slotsAt(spread_index: number) {
  return slotsForSpread(spread_index, pageCount, twoPage)
}
</script>

<template>
  <div
    ref="scroller"
    data-testid="page-strip"
    class="page-strip relative h-full w-full touch-pan-x overflow-x-auto overflow-y-hidden overscroll-x-contain"
    :class="{ 'snap-x snap-mandatory': snapping }"
  >
    <div
      data-testid="page-strip__track"
      class="relative h-full"
      :style="{ width: `${virtualizer.getTotalSize()}px` }"
    >
      <div
        v-for="snap in snap_points"
        :key="snap.offset"
        data-testid="page-strip__snap"
        aria-hidden="true"
        class="pointer-events-none absolute top-0 h-full snap-start"
        :style="{ left: `${snap.spread * viewportWidth}px`, width: `${viewportWidth}px` }"
      />

      <div
        v-for="item in virtualizer.getVirtualItems()"
        :key="item.index"
        data-testid="page-strip__spread"
        class="absolute top-0 flex h-full"
        :style="{
          left: `${item.start}px`,
          width: `${item.size}px`,
          gap: `${SPREAD_GAP}px`
        }"
      >
        <div
          v-for="unit in slotsAt(item.index)"
          :key="unit.page_index"
          data-testid="page-strip__slot"
          class="h-full shrink-0"
          :style="{ width: `${slot_width}px` }"
        >
          <slot :page-index="unit.page_index" :primary="unit.primary" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.page-strip {
  scrollbar-width: none;
}
.page-strip::-webkit-scrollbar {
  display: none;
}
</style>

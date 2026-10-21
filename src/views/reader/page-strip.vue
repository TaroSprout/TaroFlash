<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { usePageStrip } from './composables/page-strip'
import { SPREAD_GAP, pageWidth, slotsForSpread, spreadCount } from '@/utils/reader/spread'

type PageStripProps = {
  pageCount: number
  twoPage: boolean
  viewportWidth: number
  spread: number
  anchorSpread: number
  // False while the reading spread is still laying out (a load or a re-measure).
  ready?: boolean
}

type PageStripEmits = {
  turn: [spread: number]
}

const {
  pageCount,
  twoPage,
  viewportWidth,
  spread,
  anchorSpread,
  ready = true
} = defineProps<PageStripProps>()

const emit = defineEmits<PageStripEmits>()

defineSlots<{
  default: (props: { pageIndex: number; primary: boolean }) => unknown
}>()

const scroller = useTemplateRef<HTMLElement>('scroller')

const spread_count = computed(() => spreadCount(pageCount, twoPage))
const slot_width = computed(() => pageWidth(viewportWidth, twoPage))

const { virtualizer, displayed_spread, at_rest, snapping } = usePageStrip({
  scroller,
  spread_count: () => spread_count.value,
  item_size: () => viewportWidth,
  desired_spread: () => spread,
  anchor_spread: () => anchorSpread,
  ready: () => ready,
  onTurn: (target) => emit('turn', target)
})

defineExpose({ at_rest, displayed_spread, snapping })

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

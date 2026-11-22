<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { usePageStrip } from './composables/page-strip'
import { SPREAD_GAP, pageWidth, slotsForSpread } from '@/utils/reader/spread'
import type { ReaderPhase } from './composables/reader-phase'

type PageStripProps = {
  pageCount: number
  twoPage: boolean
  viewportWidth: number
  // The first word of each spread, in reading order.
  spreadKeys: number[]
  // The word whose spread to show.
  position: number
  // The strip shows the reading spread and takes swipes once the reader is ready or turning.
  phase?: ReaderPhase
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
  phase = 'ready'
} = defineProps<PageStripProps>()

const emit = defineEmits<PageStripEmits>()

defineSlots<{
  default: (props: { pageIndex: number; primary: boolean }) => unknown
}>()

const scroller = useTemplateRef<HTMLElement>('scroller')

const slot_width = computed(() => pageWidth(viewportWidth, twoPage))

const { spreads, at_rest, destination } = usePageStrip({
  scroller,
  spread_keys: () => spreadKeys,
  item_size: () => viewportWidth,
  position: () => position,
  ready: () => phase === 'ready' || phase === 'turning',
  onTurn: (key) => emit('turn', key)
})

defineExpose({ at_rest, destination })

// Its slots are keyed by side, not page number: earlier pages measuring in renumber
// every page, and a renumbered slot would remount its words.
function slotsAt(spread_index: number) {
  return slotsForSpread(spread_index, pageCount, twoPage)
}
</script>

<template>
  <div
    ref="scroller"
    data-testid="page-strip"
    class="page-strip flex h-full w-full touch-pan-x snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain"
  >
    <div
      v-for="spread in spreads"
      :key="spread.key"
      data-testid="page-strip__spread"
      class="flex h-full shrink-0 snap-start snap-always"
      :style="{ width: `${viewportWidth}px`, gap: `${SPREAD_GAP}px` }"
    >
      <div
        v-for="unit in slotsAt(spread.index)"
        :key="unit.primary ? 'primary' : 'facing'"
        data-testid="page-strip__slot"
        class="h-full shrink-0"
        :style="{ width: `${slot_width}px` }"
      >
        <slot :page-index="unit.page_index" :primary="unit.primary" />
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

<script setup lang="ts">
import GridItem from './grid-item.vue'
import { cardEditorKey, cardSearchKey } from '@/views/deck/composables'
import { deckViewShellKey } from '@/views/deck/composables/view-shell'
import {
  computed,
  inject,
  onBeforeUnmount,
  onMounted,
  useTemplateRef,
  watch,
  type ComponentPublicInstance
} from 'vue'
import { useI18n } from 'vue-i18n'
import {
  useGridGeometry,
  gridReorderGeometry,
  useGridReflow,
  useParentScrollMargin,
  usePressHold,
  useVirtualGrid
} from '@/composables/ui'
import { useReorderDrag } from '@/composables/use-reorder-drag'
import { liftListItem, dropListItem } from '@/utils/animations/list-item'

const OVERSCAN = 2
// Touch picks a card up on a press-and-hold (like iOS), so a plain swipe still
// scrolls the page; a small finger move within the window aborts the hold.
const HOLD_MS = 200
const HOLD_TOLERANCE = 8

const { t } = useI18n()

const { selection, card_attributes, reorderCard, hasNextPage, isLoading, observeSentinel } =
  inject(cardEditorKey)!
const { grid_face, is_rearranging } = inject(deckViewShellKey)!
const { is_active, displayed_cards, no_results } = inject(cardSearchKey)!
const { isCardSelected } = selection

const reorder_hold = usePressHold({ duration: HOLD_MS, tolerance: HOLD_TOLERANCE })

const root_el = useTemplateRef<HTMLElement>('root_el')
const grid = useTemplateRef<ComponentPublicInstance>('grid')
const sentinel = useTemplateRef<HTMLElement>('sentinel')

const { scroll_margin, measure: measureScrollMargin } = useParentScrollMargin(root_el, {
  onMeasure: () => virtualizer.value.measure()
})

const grid_geometry = useGridGeometry(() => grid.value?.$el, {
  onMeasure: measureScrollMargin
})
const { columns, cell_width, column_pitch, row_pitch, measured } = grid_geometry

// Shares the editor list's reorder engine; only the geometry differs — a
// card's ideal slot is read in 2-D (column + row).
const reorder = useReorderDrag({
  count: () => displayed_cards.value.length,
  enabled: () => is_rearranging.value && !is_active.value,
  topInset: () => sticky_toolbar?.getBoundingClientRect().bottom ?? 0,
  // Grows as infinite-scroll loads more rows mid-drag, so auto-scroll past the sentinel keeps going.
  maxScroll: () => scroll_margin.value + virtualizer.value.getTotalSize() - window.innerHeight,
  onReorder: reorderCard,
  geometry: {
    idealIndex: (from, dx, dy) => {
      const cols = columns.value
      const col = (from % cols) + dx / column_pitch.value
      const row = Math.floor(from / cols) + dy / row_pitch.value
      return row * cols + Math.min(cols - 1, Math.max(0, col))
    },
    position: (index) => ({
      x: (index % columns.value) * column_pitch.value,
      y: Math.floor(index / columns.value) * row_pitch.value
    })
  }
})

// Slots slide to their new positions whenever the card count changes — a
// delete leaves a gap the survivors move into instead of jumping across it.
const { reflowing } = useGridReflow(() => displayed_cards.value.length)

const { virtualizer, visible_items, flow_first_row, grid_offset } = useVirtualGrid({
  count: () => displayed_cards.value.length,
  columns,
  row_pitch,
  measured,
  scroll_margin,
  overscan: OVERSCAN,
  pinned_index: () => reorder.dragging_index.value
})

const visible_cards = computed(() =>
  visible_items.value.map((item) => ({ ...item, card: displayed_cards.value[item.index] }))
)

// Viewport-space bottom of the sticky toolbar (md+) — the inset drag auto-scroll-up starts from.
let sticky_toolbar: HTMLElement | null = null
// Held so the matching drop, which fires from a window pointerup rather than
// a DOM event on the card, can settle it back.
let lifted_card: HTMLElement | null = null

function detachedStyle(index: number) {
  const first = flow_first_row.value
  const row = Math.floor(index / columns.value)
  const y = first ? (row - first.index) * row_pitch.value : 0

  return {
    top: 0,
    left: `${(index % columns.value) * column_pitch.value}px`,
    width: `${cell_width.value}px`,
    transform: `translateY(${y}px)`
  }
}

/** The reorder engine's live gap-shift offset (px) for the card at `index`, on top of its resting slot. */
function dragTransform(index: number) {
  const offset = reorder.dragOffset(index)
  return `translate(${offset.x}px, ${offset.y}px)`
}

// Varies phase and tempo per card off its index so the idle jiggle shimmers organically, not in unison.
function jiggleStyle(index: number) {
  return {
    '--jiggle-delay': `${-(index % 11) * 47}ms`,
    '--jiggle-duration': `${240 + (index % 5) * 16}ms`
  }
}

function beginDrag(index: number, event: PointerEvent) {
  reorder.start(index, event)

  if (reorder.dragging_index.value === null) return

  lifted_card = (event.target as HTMLElement).closest<HTMLElement>('[data-testid="grid-item"]')
  if (lifted_card) liftListItem(lifted_card)
}

// Touch waits out a press-and-hold so a plain swipe still scrolls the grid; mouse picks up immediately.
function onItemPointerdown(index: number, event: PointerEvent) {
  if (!is_rearranging.value || is_active.value) return

  if (event.pointerType === 'mouse') beginDrag(index, event)
  else reorder_hold.arm(event, () => beginDrag(index, event))
}

onMounted(() => {
  sticky_toolbar = document.querySelector('[data-testid="deck-view__toolbar"]')
})

onBeforeUnmount(() => reorder_hold.cancel())

observeSentinel(sentinel)

// Settle the lifted card back to rest the moment the drag ends (engine clears
// dragging_index on the window pointerup).
watch(
  () => reorder.dragging_index.value,
  (current, previous) => {
    if (current !== null || previous === null || !lifted_card) return

    dropListItem(lifted_card)
    lifted_card = null
  }
)
</script>

<template>
  <div
    ref="root_el"
    data-testid="card-grid-container"
    class="press-hold-guard w-full py-2"
    :class="{ 'rearrange-no-select': is_rearranging }"
  >
    <p
      v-if="no_results"
      data-testid="card-grid__no-results"
      class="py-12 text-center text-base text-ink"
    >
      {{ t('deck-view.search-bar.no-results') }}
    </p>

    <div
      v-else
      data-testid="card-grid"
      class="relative w-full"
      :style="{ height: measured ? `${virtualizer.getTotalSize()}px` : '0px' }"
    >
      <transition-group
        ref="grid"
        tag="div"
        data-testid="card-grid__grid"
        class="card-grid absolute inset-x-0 top-0"
        :style="{ transform: `translateY(${grid_offset}px)` }"
        :move-class="reflowing ? 'transition-transform duration-200 ease-out' : undefined"
        leave-active-class="absolute invisible"
      >
        <div
          v-for="item in visible_cards"
          :key="item.card.client_id"
          data-testid="card-grid__item"
          class="aspect-card"
          :class="{
            absolute: item.detached,
            'z-30': item.index === reorder.dragging_index.value,
            'cursor-grabbing': item.index === reorder.dragging_index.value,
            'cursor-grab': is_rearranging && item.index !== reorder.dragging_index.value
          }"
          :style="item.detached ? detachedStyle(item.index) : undefined"
          @pointerdown="onItemPointerdown(item.index, $event)"
        >
          <div
            data-testid="card-grid__item-inner"
            :class="{
              'transition-transform duration-150 ease-out': reorder.shouldTransition(item.index)
            }"
            :style="{ transform: dragTransform(item.index) }"
          >
            <grid-item
              :card="item.card"
              :side="grid_face"
              :card_attributes="card_attributes"
              :rearranging="is_rearranging"
              :dragging="item.index === reorder.dragging_index.value"
              :style="jiggleStyle(item.index)"
              :selected="item.card.id !== undefined ? isCardSelected(item.card.id) : false"
            />
          </div>
        </div>
      </transition-group>
    </div>

    <div
      v-if="hasNextPage && !is_active"
      ref="sentinel"
      data-testid="card-grid__sentinel"
      class="w-full py-6 flex items-center justify-center text-ink-muted"
    >
      <span v-if="isLoading">{{ t('deck-view.card-grid.loading') }}</span>
    </div>
  </div>
</template>

<style scoped>
/* A press-and-hold must never race the iOS text-selection / callout gesture.
   Suppress the callout everywhere, and selection on touch pointers the whole
   time — desktop keeps click-drag text selection of card content. Both inherit,
   so setting them on the container covers every card inside. */
.press-hold-guard {
  -webkit-touch-callout: none;
}

@media (pointer: coarse) {
  .press-hold-guard {
    -webkit-user-select: none;
    user-select: none;
  }
}

/* Rearrange also suppresses selection for mouse drags (desktop pickup). */
.rearrange-no-select {
  -webkit-user-select: none;
  user-select: none;
}
</style>

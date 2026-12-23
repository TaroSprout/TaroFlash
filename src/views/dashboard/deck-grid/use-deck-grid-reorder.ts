import { computed, onBeforeUnmount, watch, type MaybeRefOrGetter, toValue } from 'vue'
import { useDeckWrites } from '@/composables/data'
import { useNoticeStore } from '@/stores/notice-store'
import { liftListItem, dropListItem } from '@/utils/animations/list-item'
import { useReorderDrag } from '@/composables/use-reorder-drag'
import { gridReorderGeometry, useGridGeometry, usePressHold } from '@/composables/ui'
import { useHeldOrder } from './held-order'

/**
 * Touch picks a card up on a press-and-hold (like iOS), so a plain swipe still
 * scrolls the page; a small finger move within the window aborts the hold.
 */
const HOLD_MS = 200
const HOLD_TOLERANCE = 8

export function useDeckGridReorder(
  grid_el: () => HTMLElement | null | undefined,
  decks: MaybeRefOrGetter<Deck[]>,
  editing: MaybeRefOrGetter<boolean>
) {
  const notice = useNoticeStore()
  const { moveDeck } = useDeckWrites()
  const { order, hold } = useHeldOrder(decks)
  const press_hold = usePressHold({ duration: HOLD_MS, tolerance: HOLD_TOLERANCE })

  const grid_geometry = useGridGeometry(grid_el)

  /** Reposition `deck_id` relative to its neighbours, resolved from a drag drop index. */
  function reorderDeck(from: number, to: number) {
    const list = order.value
    const dragged = list[from]

    if (!dragged) return

    const without = list.filter((_, i) => i !== from)
    const after = without[to - 1]?.id ?? null
    const before = without[to]?.id ?? null

    if (after === null && before === null) return

    const dropped = [...without.slice(0, to), dragged, ...without.slice(to)]
    const release = hold(dropped)

    moveDeck({ id: dragged.id, after, before }).catch(() => {
      release()
      notice.warn('toast.warn.reorder-failed')
    })
  }

  const reorder = useReorderDrag({
    count: () => order.value.length,
    enabled: () => toValue(editing),
    onReorder: reorderDeck,
    geometry: gridReorderGeometry(grid_geometry)
  })

  function dragTransform(index: number) {
    const offset = reorder.dragOffset(index)
    return `translate(${offset.x}px, ${offset.y}px)`
  }

  /**
   * Idle iOS-style jiggle: varies phase and tempo per card off its index so
   * the grid shimmers organically instead of beating in unison. Lighter
   * rotation than the deck-view card grid — the dashboard shows more cards at
   * once, so the default amplitude reads as too busy.
   */
  function jiggleStyle(index: number) {
    return {
      '--jiggle-delay': `${-(index % 11) * 47}ms`,
      '--jiggle-duration': `${240 + (index % 5) * 16}ms`,
      '--jiggle-rotation': '0.7deg'
    }
  }

  /**
   * The card lifted on pickup, held so the matching drop can settle it back —
   * the drop fires from a window pointerup, not a DOM event on the card.
   */
  let lifted_card: HTMLElement | null = null

  function beginDrag(index: number, event: PointerEvent) {
    reorder.start(index, event)

    if (reorder.dragging_index.value === null) return

    const item = (event.target as HTMLElement).closest<HTMLElement>(
      '[data-testid="deck-grid__item"]'
    )
    lifted_card = item?.querySelector<HTMLElement>('[data-testid="deck-thumbnail"]') ?? null
    if (lifted_card) liftListItem(lifted_card)
  }

  function onItemPointerdown(index: number, event: PointerEvent) {
    if (!toValue(editing)) return

    if (event.pointerType === 'mouse') {
      beginDrag(index, event)
      return
    }

    press_hold.arm(event, () => beginDrag(index, event))
  }

  onBeforeUnmount(() => press_hold.cancel())

  // Settle the lifted card the moment the engine clears dragging_index.
  watch(
    () => reorder.dragging_index.value,
    (current, previous) => {
      if (current !== null || previous === null || !lifted_card) return

      dropListItem(lifted_card)
      lifted_card = null
    }
  )

  return {
    order,
    dragging_index: computed(() => reorder.dragging_index.value),
    shouldTransition: reorder.shouldTransition,
    dragTransform,
    jiggleStyle,
    onItemPointerdown
  }
}

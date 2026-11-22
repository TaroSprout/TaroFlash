import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  toValue,
  watch,
  type ComputedRef,
  type MaybeRefOrGetter,
  type Ref,
  type ShallowRef
} from 'vue'
import { useMotionStore } from '@/stores/motion'
import { spreadIndexOf } from '@/utils/reader/spread'

// Without `scrollend`, the strip counts as at rest once it has not scrolled for this long.
const SCROLL_IDLE_MS = 80
const ALIGN_SLOP = 2

export type PageStripOptions = {
  scroller: Readonly<ShallowRef<HTMLElement | null>>
  // The first word of each spread, in reading order.
  spread_keys: MaybeRefOrGetter<number[]>
  item_size: MaybeRefOrGetter<number>
  // The word whose spread to show.
  position: MaybeRefOrGetter<number>
  ready?: MaybeRefOrGetter<boolean>
  // Called with the first word of the spread a reader turned to.
  onTurn: (key: number) => void
}

// One spread rendered in the strip.
export type WindowSpread = {
  // The spread's first word when the window was built: what a turn onto it turns to.
  // It keys the spread's DOM: stable as earlier pages measure in and renumber the
  // spreads, so a spread that stays keeps its words, and the playing word its highlight.
  key: number
  // Where the spread sits among the spread keys now.
  index: number
}

export type PageStrip = {
  // The shown spread and its neighbours, in reading order.
  spreads: Ref<WindowSpread[]>
  // Where the shown spread sits in `spreads`.
  center: ComputedRef<number>
  at_rest: Ref<boolean>
  destination: ComputedRef<number>
}

/**
 * A native scroller over three spreads — the previous, the shown and the next —
 * snapping one spread at a time. When a swipe comes to rest on a neighbour it turns
 * to that spread, then shifts the window so the new spread is the middle again and
 * puts the offset back on it, in the same frame. The offset only ever depends on how
 * many spreads come before the shown one in the window, so pages laid out elsewhere
 * in the book never move it.
 */
export function usePageStrip(options: PageStripOptions): PageStrip {
  const { scroller, spread_keys, item_size, position, ready = true, onTurn } = options

  const motion = useMotionStore()

  // The key of the spread on screen, as the window was built with it.
  const shown = ref(toValue(position))
  const spreads = shallowRef<WindowSpread[]>([])
  const at_rest = ref(true)
  const heading = ref<number | null>(null)
  const center = computed(() =>
    Math.max(
      spreads.value.findIndex((s) => s.key === shown.value),
      0
    )
  )
  const destination = computed(() => heading.value ?? shown.value)

  // The key a programmatic slide is heading for; the strip is moving but no reader is.
  let slide_key: number | null = null
  // The position moved while the strip was moving; it is shown once the strip rests.
  let pending = false
  let idle_timer: ReturnType<typeof setTimeout> | undefined
  let has_scrollend = false
  let last_left = 0

  onMounted(() => {
    const el = scroller.value

    if (!el) return

    has_scrollend = 'onscrollend' in window
    el.addEventListener('scroll', onScroll, { passive: true })
    if (has_scrollend) el.addEventListener('scrollend', onScrollEnd)
    rebuild()
  })

  onBeforeUnmount(() => {
    clearTimeout(idle_timer)
    scroller.value?.removeEventListener('scroll', onScroll)
    scroller.value?.removeEventListener('scrollend', onScrollEnd)
  })

  function indexOf(word: number): number {
    return Math.max(spreadIndexOf(toValue(spread_keys), word), 0)
  }

  function still(): boolean {
    return at_rest.value && slide_key === null
  }

  // Lay the window out around the shown spread.
  function rebuild() {
    const keys = toValue(spread_keys)

    if (keys.length === 0) {
      spreads.value = []
      return
    }

    const index = indexOf(shown.value)
    shown.value = keys[index]
    const next = [index - 1, index, index + 1]
      .filter((i) => i >= 0 && i < keys.length)
      .map((i) => ({ key: keys[i], index: i }))
    if (!sameSpreads(next, spreads.value)) spreads.value = next
  }

  function sameSpreads(a: WindowSpread[], b: WindowSpread[]): boolean {
    return a.length === b.length && a.every((s, i) => s.key === b[i].key && s.index === b[i].index)
  }

  // Mid-swipe the window holds its spreads, followed by key, so the offset under the
  // reader keeps pointing at the spread it pointed at.
  function follow() {
    const keys = toValue(spread_keys)
    spreads.value = spreads.value.map((s) => ({
      ...s,
      index: Math.min(indexOf(s.key), Math.max(keys.length - 1, 0))
    }))
  }

  function align() {
    const el = scroller.value

    if (!el || !still()) return

    el.scrollLeft = center.value * toValue(item_size)
    last_left = el.scrollLeft
  }

  function goTo(word: number) {
    const el = scroller.value
    const target = indexOf(word)
    const from = indexOf(shown.value)

    if (!el || target === from) return

    const neighbour = spreads.value.findIndex((s) => s.index === target)

    if (motion.prefers_reduced_motion || Math.abs(target - from) !== 1 || neighbour < 0) {
      shown.value = word
      rebuild()
      return
    }

    const to = neighbour * toValue(item_size)
    slide_key = spreads.value[neighbour].key
    heading.value = slide_key
    el.scrollTo({ left: to, behavior: 'smooth' })
    if (!has_scrollend) armIdle()
  }

  function onScroll() {
    if (!toValue(ready)) return

    const el = scroller.value

    if (!el) return

    // The strip putting its own offset back on the shown spread is no movement.
    const resting = Math.abs(el.scrollLeft - center.value * toValue(item_size)) <= ALIGN_SLOP
    if (slide_key === null && !(at_rest.value && resting)) at_rest.value = false

    trackHeading(el.scrollLeft)
    if (!has_scrollend) armIdle()
  }

  function trackHeading(left: number) {
    const offset = left - center.value * toValue(item_size)
    const delta = left - last_left
    last_left = left

    if (slide_key !== null || delta === 0) return

    const direction = Math.sign(offset)
    const away = Math.abs(offset) > ALIGN_SLOP && Math.sign(delta) === direction
    heading.value = away ? neighbourKey(direction) : null
  }

  function neighbourKey(direction: number): number | null {
    return spreads.value[center.value + direction]?.key ?? null
  }

  function onScrollEnd() {
    if (toValue(ready)) settle()
  }

  function armIdle() {
    clearTimeout(idle_timer)
    idle_timer = setTimeout(settle, SCROLL_IDLE_MS)
  }

  function settle() {
    const el = scroller.value
    const size = toValue(item_size)

    if (!el || size <= 0) return

    const slot = Math.round(el.scrollLeft / size)

    if (Math.abs(el.scrollLeft - slot * size) > ALIGN_SLOP) {
      if (!has_scrollend) armIdle()
      return
    }

    const landed = spreads.value[Math.min(Math.max(slot, 0), spreads.value.length - 1)]
    const sliding = slide_key !== null
    const reader_turned = !sliding && !!landed && landed.key !== shown.value

    slide_key = null
    heading.value = null
    at_rest.value = true
    if (landed) shown.value = landed.key

    if (reader_turned) {
      pending = false
      onTurn(landed.key)
    }

    rebuild()

    if (pending) {
      pending = false
      goTo(toValue(position))
    }
  }

  // Once the reading spread lays out, show it, wherever the offset drifted.
  watch(
    () => toValue(ready),
    (now_ready) => {
      if (!now_ready) return

      clearTimeout(idle_timer)
      slide_key = null
      heading.value = null
      pending = false
      at_rest.value = true
      shown.value = toValue(position)
      rebuild()
      align()
    },
    { flush: 'post' }
  )

  watch(
    () => toValue(spread_keys),
    () => (still() ? rebuild() : follow())
  )

  watch(
    () => toValue(position),
    (word) => {
      if (!toValue(ready)) return
      if (!still()) {
        pending = true
        return
      }

      goTo(word)
    }
  )

  // After the window re-renders, so the offset lands on the shown spread's new place.
  watch([spreads, () => toValue(item_size)], align, { flush: 'post' })

  return { spreads, center, at_rest, destination }
}

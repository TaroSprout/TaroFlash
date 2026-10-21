import { computed, onBeforeUnmount, onMounted, ref, toValue, watch } from 'vue'
import type { ComputedRef, MaybeRefOrGetter, Ref, ShallowRef } from 'vue'
import { useVirtualizer } from '@tanstack/vue-virtual'
import { useMotionStore } from '@/stores/motion'
import { slideScroller } from '@/utils/animations/page-strip'
import { spreadIndexOf } from '@/utils/reader/spread'

const SCROLL_IDLE_MS = 80
const GESTURES = ['wheel', 'touchstart', 'keydown'] as const
// A gesture that moves nothing (a tap on a word) lets go after this long.
const GESTURE_RELEASE_MS = 500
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

export type PageStrip = {
  virtualizer: ReturnType<typeof useVirtualizer<HTMLElement, HTMLElement>>
  // Where the shown spread sits in the strip, read off its key at the moment of use.
  displayed_spread: ComputedRef<number>
  at_rest: Ref<boolean>
  // Scroll snapping is on only through a reader's gesture: left on, the browser
  // re-snaps by itself as spreads virtualise in and out, walking the offset away.
  snapping: Ref<boolean>
}

export function usePageStrip(options: PageStripOptions): PageStrip {
  const { scroller, spread_keys, item_size, position, ready = true, onTurn } = options

  const motion = useMotionStore()

  // The key of the spread on screen. Earlier spreads laid out ahead of it move where
  // it sits in the strip, never which spread it is.
  const shown = ref(toValue(position))
  const spread_count = computed(() => toValue(spread_keys).length)
  const displayed_spread = computed(() => indexIn(toValue(spread_keys), shown.value))
  const at_rest = ref(true)

  let internal = false
  let sliding = false
  let slide_key: number | null = null
  let cancel_slide: (() => void) | undefined
  let idle_timer: ReturnType<typeof setTimeout> | undefined
  // Set by a reader's own gesture on the strip. Only a gesture turns the page: the
  // browser also moves the offset itself (clamping as the track resizes, re-snapping
  // as spreads virtualise in and out), and a turn seeks the audio.
  let gesture = false
  const snapping = ref(false)
  let release_timer: ReturnType<typeof setTimeout> | undefined

  const virtualizer = useVirtualizer<HTMLElement, HTMLElement>(
    computed(() => ({
      count: spread_count.value,
      horizontal: true,
      getScrollElement: () => scroller.value,
      estimateSize: () => toValue(item_size),
      overscan: 1
    }))
  )

  onMounted(() => {
    const el = scroller.value
    if (!el) return

    el.addEventListener('scroll', onScroll, { passive: true })
    for (const type of GESTURES) el.addEventListener(type, onGesture, { passive: true })
    recenter()
  })

  onBeforeUnmount(() => {
    clearTimeout(idle_timer)
    clearTimeout(release_timer)
    scroller.value?.removeEventListener('scroll', onScroll)
    for (const type of GESTURES) scroller.value?.removeEventListener(type, onGesture)
  })

  function clampSpread(index: number): number {
    const last = spread_count.value - 1
    if (last < 0) return 0
    return Math.min(Math.max(index, 0), last)
  }

  // Where the spread holding `word` sits among `keys`; the first when it comes before them.
  function indexIn(keys: number[], word: number): number {
    return Math.max(spreadIndexOf(keys, word), 0)
  }

  function keyAt(index: number): number {
    return toValue(spread_keys)[clampSpread(index)] ?? shown.value
  }

  function recenter() {
    const el = scroller.value
    if (!el) return

    internal = true
    el.scrollLeft = displayed_spread.value * toValue(item_size)
    requestAnimationFrame(() => (internal = false))
  }

  function goTo(target: number) {
    const el = scroller.value
    const clamped = clampSpread(target)
    if (!el || clamped === displayed_spread.value) return

    const to = clamped * toValue(item_size)
    const step = Math.abs(clamped - displayed_spread.value)

    if (motion.prefers_reduced_motion || step !== 1) {
      jumpTo(el, clamped, to)
      return
    }

    slide(el, clamped, to)
  }

  function jumpTo(el: HTMLElement, spread: number, to: number) {
    internal = true
    el.scrollLeft = to
    shown.value = keyAt(spread)
    requestAnimationFrame(() => (internal = false))
  }

  // Spreads laid out ahead of the shown one move it along the track: move the
  // offset with it, by as many spreads as its key's position moved, so the page
  // under the reader stays put — an in-flight slide re-aims at its key's new place.
  function keepShown(keys: number[], before: number[]) {
    const delta = indexIn(keys, shown.value) - indexIn(before, shown.value)
    if (delta === 0 || !toValue(ready)) return

    const el = scroller.value
    if (!el) return

    if (sliding && slide_key !== null) {
      el.scrollLeft += delta * toValue(item_size)
      runSlide(el, indexIn(keys, slide_key) * toValue(item_size))
      return
    }

    internal = true
    el.scrollLeft += delta * toValue(item_size)
    requestAnimationFrame(() => (internal = false))
  }

  function slide(el: HTMLElement, spread: number, to: number) {
    if (sliding) return

    sliding = true
    slide_key = keyAt(spread)
    internal = true
    el.style.scrollSnapType = 'none'

    runSlide(el, to)
  }

  function runSlide(el: HTMLElement, to: number) {
    cancel_slide?.()

    cancel_slide = slideScroller(el, to, () => {
      cancel_slide = undefined
      el.style.scrollSnapType = ''
      if (slide_key !== null) shown.value = slide_key
      slide_key = null
      sliding = false
      requestAnimationFrame(() => (internal = false))
    })
  }

  function onGesture() {
    gesture = true
    snapping.value = true
    clearTimeout(release_timer)
    release_timer = setTimeout(release, GESTURE_RELEASE_MS)
  }

  function release() {
    gesture = false
    snapping.value = false
  }

  function onScroll() {
    // While the pages lay out, the browser's clamping of the offset is no turn.
    if (internal || !toValue(ready)) return
    clearTimeout(release_timer)

    at_rest.value = false
    clearTimeout(idle_timer)
    idle_timer = setTimeout(commitScroll, SCROLL_IDLE_MS)
  }

  function commitScroll() {
    const el = scroller.value
    const size = toValue(item_size)
    if (!el || size <= 0) return

    const slot = Math.round(el.scrollLeft / size)
    if (Math.abs(el.scrollLeft - slot * size) > ALIGN_SLOP) {
      idle_timer = setTimeout(commitScroll, SCROLL_IDLE_MS)
      return
    }

    at_rest.value = true

    const turned = gesture
    release()

    const clamped = clampSpread(slot)
    if (clamped === displayed_spread.value) return

    if (!turned) return recenter()

    shown.value = keyAt(clamped)
    onTurn(shown.value)
  }

  // Once the reading spread lays out, show it, wherever the offset drifted.
  watch(
    () => toValue(ready),
    (now_ready) => {
      if (!now_ready) return
      clearTimeout(idle_timer)
      clearTimeout(release_timer)
      release()
      at_rest.value = true
      shown.value = keyAt(indexIn(toValue(spread_keys), toValue(position)))
      recenter()
    },
    { flush: 'post' }
  )

  // After the track re-renders, so a grown track has room for the offset it keeps.
  watch(
    [() => toValue(spread_keys), () => toValue(position)],
    ([keys, word], [before]) => {
      if (keys !== before) keepShown(keys, before)
      goTo(indexIn(keys, word))
    },
    { flush: 'post' }
  )

  watch(
    () => toValue(item_size),
    () => {
      virtualizer.value.measure()
      recenter()
    }
  )

  return { virtualizer, displayed_spread, at_rest, snapping }
}

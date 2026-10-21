import { computed, onBeforeUnmount, onMounted, ref, toValue, watch } from 'vue'
import type { MaybeRefOrGetter, Ref, ShallowRef } from 'vue'
import { useVirtualizer } from '@tanstack/vue-virtual'
import { useMotionStore } from '@/stores/motion'
import { slideScroller } from '@/utils/animations/page-strip'

const SCROLL_IDLE_MS = 80
const GESTURES = ['wheel', 'touchstart', 'keydown'] as const
// A gesture that moves nothing (a tap on a word) lets go after this long.
const GESTURE_RELEASE_MS = 500
const ALIGN_SLOP = 2

export type PageStripOptions = {
  scroller: Readonly<ShallowRef<HTMLElement | null>>
  spread_count: MaybeRefOrGetter<number>
  item_size: MaybeRefOrGetter<number>
  desired_spread: MaybeRefOrGetter<number>
  anchor_spread: MaybeRefOrGetter<number>
  ready?: MaybeRefOrGetter<boolean>
  onTurn: (spread: number) => void
}

export type PageStrip = {
  virtualizer: ReturnType<typeof useVirtualizer<HTMLElement, HTMLElement>>
  displayed_spread: Ref<number>
  at_rest: Ref<boolean>
  // Scroll snapping is on only through a reader's gesture: left on, the browser
  // re-snaps by itself as spreads virtualise in and out, walking the offset away.
  snapping: Ref<boolean>
}

export function usePageStrip(options: PageStripOptions): PageStrip {
  const {
    scroller,
    spread_count,
    item_size,
    desired_spread,
    anchor_spread,
    ready = true,
    onTurn
  } = options

  const motion = useMotionStore()

  const desired = toValue(desired_spread)
  const initial_spread = clampSpread(desired)
  const displayed_spread = ref(initial_spread)
  const at_rest = ref(true)

  let internal = false
  let sliding = false
  let slide_target: number | null = null
  let cancel_slide: (() => void) | undefined
  let idle_timer: ReturnType<typeof setTimeout> | undefined
  let prev_anchor = toValue(anchor_spread)
  // Set by a reader's own gesture on the strip. Only a gesture turns the page: the
  // browser also moves the offset itself (clamping as the track resizes, re-snapping
  // as spreads virtualise in and out), and a turn seeks the audio.
  let gesture = false
  const snapping = ref(false)
  let release_timer: ReturnType<typeof setTimeout> | undefined

  const virtualizer = useVirtualizer<HTMLElement, HTMLElement>(
    computed(() => ({
      count: toValue(spread_count),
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
    const last = toValue(spread_count) - 1
    if (last < 0) return 0
    return Math.min(Math.max(index, 0), last)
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
    displayed_spread.value = spread
    requestAnimationFrame(() => (internal = false))
  }

  // Earlier spreads measured behind the reading position push every existing
  // spread's index up by the same amount. Shift the scroll offset and the
  // displayed index by that delta so the page under the reader stays put — the
  // desired-spread watcher then sees a value it's already at and never moves.
  function compensatePrepend(next: number) {
    const delta = next - prev_anchor
    prev_anchor = next
    if (delta === 0 || !toValue(ready)) return

    displayed_spread.value = clampSpread(displayed_spread.value + delta)

    const el = scroller.value
    if (!el) return

    if (sliding && slide_target !== null) {
      slide_target = clampSpread(slide_target + delta)
      el.scrollLeft += delta * toValue(item_size)
      runSlide(el, slide_target * toValue(item_size))
      return
    }

    internal = true
    el.scrollLeft += delta * toValue(item_size)
    requestAnimationFrame(() => (internal = false))
  }

  function slide(el: HTMLElement, spread: number, to: number) {
    if (sliding) return

    sliding = true
    slide_target = spread
    internal = true
    el.style.scrollSnapType = 'none'

    runSlide(el, to)
  }

  function runSlide(el: HTMLElement, to: number) {
    cancel_slide?.()

    cancel_slide = slideScroller(el, to, () => {
      cancel_slide = undefined
      el.style.scrollSnapType = ''
      if (slide_target !== null) displayed_spread.value = slide_target
      slide_target = null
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

    displayed_spread.value = clamped
    onTurn(clamped)
  }

  watch(() => toValue(anchor_spread), compensatePrepend)

  // Once the reading spread lays out, show the anchor spread, wherever the offset drifted.
  watch(
    () => toValue(ready),
    (now_ready) => {
      if (!now_ready) return
      clearTimeout(idle_timer)
      clearTimeout(release_timer)
      release()
      at_rest.value = true
      prev_anchor = toValue(anchor_spread)
      displayed_spread.value = clampSpread(prev_anchor)
      recenter()
    },
    { flush: 'post' }
  )

  watch(() => toValue(desired_spread), goTo)

  watch(
    () => toValue(item_size),
    () => {
      virtualizer.value.measure()
      recenter()
    }
  )

  watch(
    () => toValue(spread_count),
    () => {
      const clamped = clampSpread(displayed_spread.value)
      if (clamped !== displayed_spread.value) {
        displayed_spread.value = clamped
        recenter()
      }
    }
  )

  return { virtualizer, displayed_spread, at_rest, snapping }
}

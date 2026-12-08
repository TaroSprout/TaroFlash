import { onUnmounted, toValue, type MaybeRefOrGetter } from 'vue'

type ScrollAxis = 'x' | 'y'

/**
 * Locks background scrolling without mutating `<html>`/`<body>` layout. The
 * lock releases on unmount.
 *
 * @param container - the element whose scrolling stays live (e.g. the open
 *   modal). Read lazily, so it may resolve after `lock()` is first called.
 */
export function useScrollLock(container: MaybeRefOrGetter<HTMLElement | null | undefined>) {
  let scroll_locked = false
  let touch_start_x = 0
  let touch_start_y = 0

  onUnmounted(unlock)

  /**
   * The subtree the gesture is allowed to scroll: the locked container, or a panel that opted in
   * with `data-scroll-live`. A teleported popover renders on `<body>`, outside the container, so
   * without the opt-in its own scrollers read as background and every wheel over them is
   * cancelled.
   */
  function liveRoot(target: Node): HTMLElement | null {
    const root = toValue(container)

    if (root?.contains(target)) return root

    const el = target instanceof HTMLElement ? target : target.parentElement
    return el?.closest<HTMLElement>('[data-scroll-live]') ?? null
  }

  function wouldScrollBackground(
    target: EventTarget | null,
    axis: ScrollAxis,
    forward: boolean
  ): boolean {
    if (!(target instanceof Node)) return true

    const root = liveRoot(target)

    if (!root) return true

    const scroller = scrollableAncestor(target, root, axis)

    if (!scroller) return true

    return forward ? atEnd(scroller, axis) : atStart(scroller, axis)
  }

  function onTouchStart(e: TouchEvent) {
    touch_start_x = e.touches[0]?.clientX ?? 0
    touch_start_y = e.touches[0]?.clientY ?? 0
  }

  function onTouchMove(e: TouchEvent) {
    if (e.touches.length > 1) return // let pinch-zoom through

    const dx = touch_start_x - (e.touches[0]?.clientX ?? 0)
    const dy = touch_start_y - (e.touches[0]?.clientY ?? 0)
    const { axis, forward } = gestureOf(dx, dy)

    if (wouldScrollBackground(e.target, axis, forward)) e.preventDefault()
  }

  function onWheel(e: WheelEvent) {
    const { axis, forward } = gestureOf(e.deltaX, e.deltaY)

    if (wouldScrollBackground(e.target, axis, forward)) e.preventDefault()
  }

  /** Start swallowing background scroll events. No-op if already locked. */
  function lock() {
    if (scroll_locked) return

    scroll_locked = true

    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    window.addEventListener('wheel', onWheel, { passive: false })
  }

  /** Release the lock and restore normal scrolling. No-op if not locked. */
  function unlock() {
    if (!scroll_locked) return

    scroll_locked = false

    window.removeEventListener('touchstart', onTouchStart)
    window.removeEventListener('touchmove', onTouchMove)
    window.removeEventListener('wheel', onWheel)
  }

  return { lock, unlock }
}

function gestureOf(dx: number, dy: number): { axis: ScrollAxis; forward: boolean } {
  const horizontal = Math.abs(dx) > Math.abs(dy)

  return horizontal ? { axis: 'x', forward: dx > 0 } : { axis: 'y', forward: dy > 0 }
}

function scrollableAncestor(node: Node, root: HTMLElement, axis: ScrollAxis): HTMLElement | null {
  let el = node instanceof HTMLElement ? node : node.parentElement

  while (el && root.contains(el)) {
    if (scrollsAlong(el, axis)) return el

    el = el.parentElement
  }
  return null
}

function scrollsAlong(el: HTMLElement, axis: ScrollAxis): boolean {
  const style = getComputedStyle(el)
  const overflow = axis === 'x' ? style.overflowX : style.overflowY
  const scrollable = overflow === 'auto' || overflow === 'scroll'

  if (!scrollable) return false

  return axis === 'x' ? el.scrollWidth > el.clientWidth : el.scrollHeight > el.clientHeight
}

function atStart(el: HTMLElement, axis: ScrollAxis): boolean {
  const position = axis === 'x' ? el.scrollLeft : el.scrollTop

  return position <= 0
}

function atEnd(el: HTMLElement, axis: ScrollAxis): boolean {
  if (axis === 'x') return Math.ceil(el.scrollLeft + el.clientWidth) >= el.scrollWidth

  return Math.ceil(el.scrollTop + el.clientHeight) >= el.scrollHeight
}

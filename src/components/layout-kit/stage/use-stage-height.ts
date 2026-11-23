import { ref, watch, type Ref } from 'vue'
import { useStageDriver, type DriveOptions } from './use-stage-driver'

type StageHeightOptions = {
  /**
   * Returns false to record content's new size as the baseline without animating
   * to it — for a box that's off-screen, or whose height an outside effect is
   * driving this frame. Defaults to always animating.
   */
  active?: () => boolean
  /** Called once each height change settles; not on a silently-recorded baseline. */
  onSettled?: () => void
  /** Sets the height in one frame with no tween, skipping the reserve-tween budget. */
  snap?: boolean
}

/**
 * Grows or shrinks the measured box to follow its content's natural height,
 * tweening through the motion driver and clipping the box only while it moves.
 *
 * One height tween runs per box at a time. An outside owner takes the height
 * with `claimHeight()`, releasing through the returned callback; while any claim
 * is open the box's own resize tween stands down so the two never compete.
 *
 * @param box - the measured element whose height is animated; must tolerate `overflow: hidden`.
 * @param content - the in-flow element whose natural height drives the target.
 * @param options - `active` gate and `onSettled` callback; see {@link StageHeightOptions}.
 */
export function useStageHeight(
  box: Ref<HTMLElement | null>,
  content: Ref<HTMLElement | null>,
  { active = () => true, onSettled, snap = false }: StageHeightOptions = {}
) {
  const claims = ref(0)
  const driver = useStageDriver(box)

  let observer: ResizeObserver | null = null
  let last = 0
  // The box's height as it sits at rest — the height to tween from, since a resize fires only after the box has reflowed.
  let rested = 0

  function handBack() {
    const el = box.value

    if (!el) return

    el.style.removeProperty('overflow')
    el.style.removeProperty('height')
    rested = el.offsetHeight
  }

  function recordRested() {
    rested = box.value?.offsetHeight ?? rested
  }

  /**
   * Reads the height the box wants with its current content, without leaving that value pinned —
   * the caller decides whether to snap or tween toward it from where it is now.
   */
  function measureNatural(el: HTMLElement, restore: string): number {
    el.style.removeProperty('height')
    const natural = el.offsetHeight
    el.style.height = restore

    return natural
  }

  function snapTo(el: HTMLElement, target: number) {
    const isCurrent = driver.claim()

    el.style.height = `${target}px`
    requestAnimationFrame(() => {
      if (!isCurrent()) return

      handBack()
      onSettled?.()
    })
  }

  function settleAuto() {
    recordRested()
    onSettled?.()
  }

  function changeHeight() {
    const el = box.value

    if (!el || claims.value > 0) return

    driver.cancel()

    // Tween from the tracked resting height; the box has already reflowed to the new content.
    const from = rested
    const target = measureNatural(el, `${from}px`)

    if (target === from) return handBack()

    if (snap) return snapTo(el, target)

    driver.driveHeight(target, { from, handBack: true, onSettled: settleAuto })
  }

  function driveHeight(target: number, options: DriveOptions = {}) {
    function settleDriven() {
      recordRested()
      options.onSettled?.()
    }

    return driver.driveHeight(target, { ...options, onSettled: settleDriven })
  }

  function onResize() {
    const target = content.value?.offsetHeight ?? 0

    if (target === last) return

    // Track the baseline and resting height even while inactive, so a later active change tweens from where the box now sits.
    last = target

    if (!active()) {
      recordRested()
      return
    }

    changeHeight()
  }

  /**
   * Takes the box's height for an outside animation; the box's own resize tween
   * stands down until the returned release runs. Idempotent, so a double release
   * can't drop another owner's claim early.
   */
  function claimHeight() {
    claims.value++
    let released = false

    return () => {
      if (released) return

      released = true
      claims.value = Math.max(0, claims.value - 1)
    }
  }

  watch(
    content,
    (el) => {
      observer?.disconnect()
      observer = null
      last = el?.offsetHeight ?? 0
      rested = box.value?.offsetHeight ?? 0

      if (!el) return

      observer = new ResizeObserver(onResize)
      observer.observe(el)
    },
    { immediate: true, flush: 'post' }
  )

  // An outside owner just claimed the height — drop our own tween so it drives alone.
  watch(claims, (count) => {
    if (count === 0) return

    driver.cancel()
    handBack()
  })

  return { claimHeight, driveHeight }
}

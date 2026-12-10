import { ref } from 'vue'
import { Rating, type Grade } from 'ts-fsrs'
import { emitSfx } from '@/sfx/bus'
import type { SwipeSignals } from '@type/study-session'

type CardDragOptions = {
  onPrimed: (grade: Grade | null) => void
}

type DragPoint = { dx: number; dy: number }

type DragSample = DragPoint & { at: number }

export const SWIPE_DISTANCE_THRESHOLD = 50

const FULL_REVEAL_DISTANCE = 150

const RELEASE_SAMPLES = 5

export function useCardDrag({ onPrimed }: CardDragOptions) {
  const card_offset = ref(0)
  const primed_grade = ref<Grade | null>(null)
  let samples: DragSample[] = []
  let travelled = 0
  let crossed_fail = false

  function track(dx: number, dy = 0, at = performance.now()): number {
    if (toSwipeZone(card_offset.value) !== toSwipeZone(dx)) emitSfx('gesture.zone-cross')

    card_offset.value = dx
    updatePrimed(dx)
    sample({ dx, dy, at })

    return Math.min(Math.abs(dx) / FULL_REVEAL_DISTANCE, 1)
  }

  function sample(next: DragSample) {
    const last = samples.at(-1) ?? ORIGIN

    travelled += distance(last, next)
    crossed_fail ||= next.dx < -SWIPE_DISTANCE_THRESHOLD
    samples = [...samples.slice(1 - RELEASE_SAMPLES), next]
  }

  function swipeOf(released: DragPoint, grade: Grade, at = performance.now()): SwipeSignals {
    const last = samples.at(-1) ?? ORIGIN
    const path = travelled + distance(last, released)
    const net = distance(ORIGIN, released)
    const straightness = path > 0 ? Math.min(1, net / path) : 1
    const velocity = releaseVelocity(samples[0], { ...released, at })

    return { crossed_fail: grade === Rating.Good ? crossed_fail : null, velocity, straightness }
  }

  function begin() {
    samples = []
    travelled = 0
    crossed_fail = false
  }

  function releasedGrade(dx: number): Grade | null {
    return toPrimedGrade(dx)
  }

  function release() {
    primed_grade.value = null
    begin()
  }

  function land() {
    card_offset.value = 0
  }

  function settle() {
    card_offset.value = 0
    begin()

    if (primed_grade.value === null) return

    primed_grade.value = null
    onPrimed(null)
  }

  function updatePrimed(dx: number) {
    const primed = toPrimedGrade(dx)

    if (primed === primed_grade.value) return

    primed_grade.value = primed
    onPrimed(primed)
  }

  return { card_offset, begin, track, swipeOf, releasedGrade, release, land, settle }
}

const ORIGIN: DragPoint = { dx: 0, dy: 0 }

function distance(from: DragPoint, to: DragPoint): number {
  return Math.hypot(to.dx - from.dx, to.dy - from.dy)
}

function releaseVelocity(from: DragSample | undefined, to: DragSample): number {
  if (!from || to.at <= from.at) return 0

  return distance(from, to) / (to.at - from.at)
}

function toPrimedGrade(dx: number): Grade | null {
  if (dx > SWIPE_DISTANCE_THRESHOLD) return Rating.Good
  if (dx < -SWIPE_DISTANCE_THRESHOLD) return Rating.Again

  return null
}

function toSwipeZone(offset: number) {
  if (offset > SWIPE_DISTANCE_THRESHOLD) return 1
  if (offset < -SWIPE_DISTANCE_THRESHOLD) return -1

  return 0
}

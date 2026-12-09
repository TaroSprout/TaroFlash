import { ref } from 'vue'
import { Rating, type Grade } from 'ts-fsrs'
import { emitSfx } from '@/sfx/bus'

type CardDragOptions = {
  onPrimed: (grade: Grade | null) => void
}

export const SWIPE_DISTANCE_THRESHOLD = 50

const FULL_REVEAL_DISTANCE = 150

export function useCardDrag({ onPrimed }: CardDragOptions) {
  const card_offset = ref(0)
  const primed_grade = ref<Grade | null>(null)

  function track(dx: number): number {
    if (toSwipeZone(card_offset.value) !== toSwipeZone(dx)) emitSfx('gesture.zone-cross')

    card_offset.value = dx
    updatePrimed(dx)

    return Math.min(Math.abs(dx) / FULL_REVEAL_DISTANCE, 1)
  }

  function releasedGrade(dx: number): Grade | null {
    return toPrimedGrade(dx)
  }

  function release() {
    primed_grade.value = null
  }

  function land() {
    card_offset.value = 0
  }

  function settle() {
    card_offset.value = 0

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

  return { card_offset, track, releasedGrade, release, land, settle }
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

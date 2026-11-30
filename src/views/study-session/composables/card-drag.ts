import { ref } from 'vue'
import { Rating, type Grade } from 'ts-fsrs'
import { emitSfx } from '@/sfx/bus'

type CardDragOptions = {
  show_all_ratings: () => boolean
  onPrimed: (grade: Grade | null) => void
}

export const SWIPE_DISTANCE_THRESHOLD = 50

const VERTICAL_RATING_THRESHOLD = 50
const FULL_REVEAL_DISTANCE = 150

export function useCardDrag({ show_all_ratings, onPrimed }: CardDragOptions) {
  const card_offset = ref(0)
  const drag_rating = ref<Grade>(Rating.Good)
  const primed_grade = ref<Grade | null>(null)

  function track(dx: number, dy: number): number {
    if (toSwipeZone(card_offset.value) !== toSwipeZone(dx)) emitSfx('gesture.zone-cross')

    card_offset.value = dx
    updateDragRating(dx, dy)
    updatePrimed(dx)

    return Math.min(Math.abs(dx) / FULL_REVEAL_DISTANCE, 1)
  }

  function releasedGrade(dx: number): Grade | null {
    if (Math.abs(dx) <= SWIPE_DISTANCE_THRESHOLD) return null

    return dx > 0 ? drag_rating.value : Rating.Again
  }

  function release() {
    primed_grade.value = null
  }

  function land() {
    card_offset.value = 0
  }

  function settle() {
    card_offset.value = 0
    drag_rating.value = Rating.Good

    if (primed_grade.value === null) return

    primed_grade.value = null
    onPrimed(null)
  }

  function updateDragRating(dx: number, dy: number) {
    if (!show_all_ratings() || dx <= SWIPE_DISTANCE_THRESHOLD) {
      drag_rating.value = Rating.Good
      return
    }

    const rating = toDragRating(dy)

    if (rating === drag_rating.value) return

    emitSfx('gesture.zone-cross')
    drag_rating.value = rating
  }

  function updatePrimed(dx: number) {
    const primed = toPrimedGrade(dx, drag_rating.value)

    if (primed === primed_grade.value) return

    primed_grade.value = primed
    onPrimed(primed)
  }

  return { card_offset, drag_rating, track, releasedGrade, release, land, settle }
}

function toDragRating(dy: number): Grade {
  if (dy < -VERTICAL_RATING_THRESHOLD) return Rating.Easy
  if (dy > VERTICAL_RATING_THRESHOLD) return Rating.Hard

  return Rating.Good
}

function toPrimedGrade(dx: number, drag_rating: Grade): Grade | null {
  if (dx > SWIPE_DISTANCE_THRESHOLD) return drag_rating
  if (dx < -SWIPE_DISTANCE_THRESHOLD) return Rating.Again

  return null
}

function toSwipeZone(offset: number) {
  if (offset > SWIPE_DISTANCE_THRESHOLD) return 1
  if (offset < -SWIPE_DISTANCE_THRESHOLD) return -1

  return 0
}

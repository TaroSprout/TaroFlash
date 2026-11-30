import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'
import { Rating } from 'ts-fsrs'
import { SWIPE_DISTANCE_THRESHOLD, useCardDrag } from '@/views/study-session/composables/card-drag'

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))

vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx }))

function dragOf({ show_all_ratings = false } = {}) {
  const onPrimed = vi.fn()
  const drag = useCardDrag({ show_all_ratings: () => show_all_ratings, onPrimed })

  return { drag, onPrimed }
}

beforeEach(() => {
  mockEmitSfx.mockClear()
})

describe('track', () => {
  test('follows the drag offset', () => {
    const { drag } = dragOf()

    drag.track(30, 0)

    expect(drag.card_offset.value).toBe(30)
  })

  test('reports how far the drag has revealed the next card, capped at full', () => {
    const { drag } = dragOf()

    expect(drag.track(75, 0)).toBe(0.5)
    expect(drag.track(-75, 0)).toBe(0.5)
    expect(drag.track(400, 0)).toBe(1)
  })

  test('plays the zone-cross cue only when the drag crosses into a new swipe zone', () => {
    const { drag } = dragOf()

    drag.track(SWIPE_DISTANCE_THRESHOLD, 0)
    expect(mockEmitSfx).not.toHaveBeenCalled()

    drag.track(SWIPE_DISTANCE_THRESHOLD + 1, 0)
    drag.track(80, 0)
    expect(mockEmitSfx).toHaveBeenCalledOnce()

    drag.track(-80, 0)
    expect(mockEmitSfx).toHaveBeenCalledTimes(2)
  })
})

describe('priming', () => {
  test('primes Good past the pass line and Again past the fail line', () => {
    const { drag, onPrimed } = dragOf()

    drag.track(80, 0)
    drag.track(-80, 0)

    expect(onPrimed.mock.calls).toEqual([[Rating.Good], [Rating.Again]])
  })

  test('reports a change only, clearing back to none in the neutral zone', () => {
    const { drag, onPrimed } = dragOf()

    drag.track(80, 0)
    drag.track(90, 0)
    drag.track(10, 0)

    expect(onPrimed.mock.calls).toEqual([[Rating.Good], [null]])
  })
})

describe('the vertical drag rating', () => {
  test.each([
    [-51, Rating.Easy],
    [-50, Rating.Good],
    [50, Rating.Good],
    [51, Rating.Hard]
  ])('with all ratings shown, a dy of %i past the pass line rates %i', (dy, rating) => {
    const { drag, onPrimed } = dragOf({ show_all_ratings: true })

    drag.track(80, dy)

    expect(drag.drag_rating.value).toBe(rating)
    expect(onPrimed).toHaveBeenLastCalledWith(rating)
  })

  test('stays Good when only pass and fail are shown', () => {
    const { drag } = dragOf()

    drag.track(80, 80)

    expect(drag.drag_rating.value).toBe(Rating.Good)
  })

  test('drops back to Good once the drag leaves the pass zone', () => {
    const { drag } = dragOf({ show_all_ratings: true })

    drag.track(80, 80)
    drag.track(20, 80)

    expect(drag.drag_rating.value).toBe(Rating.Good)
  })
})

describe('releasedGrade', () => {
  test('grades a release past either line, using the drag rating on the pass side', () => {
    const { drag } = dragOf({ show_all_ratings: true })

    drag.track(80, 80)

    expect(drag.releasedGrade(80)).toBe(Rating.Hard)
    expect(drag.releasedGrade(-80)).toBe(Rating.Again)
  })

  test('grades nothing for a release inside the lines', () => {
    const { drag } = dragOf()

    expect(drag.releasedGrade(SWIPE_DISTANCE_THRESHOLD)).toBeNull()
    expect(drag.releasedGrade(-SWIPE_DISTANCE_THRESHOLD)).toBeNull()
  })
})

describe('ending a drag', () => {
  test('settle returns to rest and clears a primed grade', () => {
    const { drag, onPrimed } = dragOf({ show_all_ratings: true })
    drag.track(80, 80)

    drag.settle()

    expect(drag.card_offset.value).toBe(0)
    expect(drag.drag_rating.value).toBe(Rating.Good)
    expect(onPrimed).toHaveBeenLastCalledWith(null)
  })

  test('settle reports nothing when no grade was primed', () => {
    const { drag, onPrimed } = dragOf()

    drag.settle()

    expect(onPrimed).not.toHaveBeenCalled()
  })

  test('release forgets the primed grade without reporting it', () => {
    const { drag, onPrimed } = dragOf()
    drag.track(80, 0)

    drag.release()
    drag.settle()

    expect(onPrimed.mock.calls).toEqual([[Rating.Good]])
  })

  test('land returns the offset to rest', () => {
    const { drag } = dragOf()
    drag.track(80, 0)

    drag.land()

    expect(drag.card_offset.value).toBe(0)
  })
})

import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'
import { Rating } from 'ts-fsrs'
import { SWIPE_DISTANCE_THRESHOLD, useCardDrag } from '@/views/study-session/composables/card-drag'

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))

vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx }))

function dragOf() {
  const onPrimed = vi.fn()
  const drag = useCardDrag({ onPrimed })

  return { drag, onPrimed }
}

beforeEach(() => {
  mockEmitSfx.mockClear()
})

describe('track', () => {
  test('follows the drag offset', () => {
    const { drag } = dragOf()

    drag.track(30)

    expect(drag.card_offset.value).toBe(30)
  })

  test('reports how far the drag has revealed the next card, capped at full', () => {
    const { drag } = dragOf()

    expect(drag.track(75)).toBe(0.5)
    expect(drag.track(-75)).toBe(0.5)
    expect(drag.track(400)).toBe(1)
  })

  test('plays the zone-cross cue only when the drag crosses into a new swipe zone', () => {
    const { drag } = dragOf()

    drag.track(SWIPE_DISTANCE_THRESHOLD)
    expect(mockEmitSfx).not.toHaveBeenCalled()

    drag.track(SWIPE_DISTANCE_THRESHOLD + 1)
    drag.track(80)
    expect(mockEmitSfx).toHaveBeenCalledOnce()

    drag.track(-80)
    expect(mockEmitSfx).toHaveBeenCalledTimes(2)
  })
})

describe('priming', () => {
  test('primes Good past the pass line and Again past the fail line', () => {
    const { drag, onPrimed } = dragOf()

    drag.track(80)
    drag.track(-80)

    expect(onPrimed.mock.calls).toEqual([[Rating.Good], [Rating.Again]])
  })

  test('reports a change only, clearing back to none in the neutral zone', () => {
    const { drag, onPrimed } = dragOf()

    drag.track(80)
    drag.track(90)
    drag.track(10)

    expect(onPrimed.mock.calls).toEqual([[Rating.Good], [null]])
  })
})

describe('releasedGrade', () => {
  test('grades Good past the pass line and Again past the fail line', () => {
    const { drag } = dragOf()

    expect(drag.releasedGrade(80)).toBe(Rating.Good)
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
    const { drag, onPrimed } = dragOf()
    drag.track(80)

    drag.settle()

    expect(drag.card_offset.value).toBe(0)
    expect(onPrimed).toHaveBeenLastCalledWith(null)
  })

  test('settle reports nothing when no grade was primed', () => {
    const { drag, onPrimed } = dragOf()

    drag.settle()

    expect(onPrimed).not.toHaveBeenCalled()
  })

  test('release forgets the primed grade without reporting it', () => {
    const { drag, onPrimed } = dragOf()
    drag.track(80)

    drag.release()
    drag.settle()

    expect(onPrimed.mock.calls).toEqual([[Rating.Good]])
  })

  test('land returns the offset to rest', () => {
    const { drag } = dragOf()
    drag.track(80)

    drag.land()

    expect(drag.card_offset.value).toBe(0)
  })
})

describe('swipeOf', () => {
  test('flags a pass that went past the fail line first', () => {
    const { drag } = dragOf()
    drag.track(-80, 0, 0)
    drag.track(80, 0, 100)

    expect(drag.swipeOf({ dx: 80, dy: 0 }, Rating.Good, 120).crossed_fail).toBe(true)
  })

  test('leaves a pass that never reached the fail line unflagged', () => {
    const { drag } = dragOf()
    drag.track(-SWIPE_DISTANCE_THRESHOLD, 0, 0)
    drag.track(80, 0, 100)

    expect(drag.swipeOf({ dx: 80, dy: 0 }, Rating.Good, 120).crossed_fail).toBe(false)
  })

  test('has no fail-side crossing for a fail', () => {
    const { drag } = dragOf()
    drag.track(-80, 0, 0)

    expect(drag.swipeOf({ dx: -80, dy: 0 }, Rating.Again, 50).crossed_fail).toBeNull()
  })

  test('reads a dead-straight drag as fully straight', () => {
    const { drag } = dragOf()
    drag.track(40, 0, 0)
    drag.track(80, 0, 50)

    expect(drag.swipeOf({ dx: 80, dy: 0 }, Rating.Good, 60).straightness).toBe(1)
  })

  test('reads a doubled-back drag as its net reach over the path travelled', () => {
    const { drag } = dragOf()
    drag.track(-60, 0, 0)
    drag.track(60, 0, 100)

    expect(drag.swipeOf({ dx: 60, dy: 0 }, Rating.Good, 120).straightness).toBe(60 / 180)
  })

  test('measures the release speed over the last few samples, not the whole drag', () => {
    const { drag } = dragOf()
    drag.track(10, 0, 0)
    drag.track(20, 0, 1000)
    drag.track(30, 0, 2000)
    drag.track(40, 0, 3000)
    drag.track(50, 0, 3010)
    drag.track(60, 0, 3020)
    drag.track(70, 0, 3030)
    drag.track(80, 0, 3040)

    expect(drag.swipeOf({ dx: 90, dy: 0 }, Rating.Good, 3050).velocity).toBe(1)
  })

  test('forgets the previous drag once a new one begins', () => {
    const { drag } = dragOf()
    drag.track(-80, 0, 0)
    drag.begin()
    drag.track(80, 0, 100)

    expect(drag.swipeOf({ dx: 80, dy: 0 }, Rating.Good, 110)).toMatchObject({
      crossed_fail: false,
      straightness: 1
    })
  })

  test('primes Good and Again at the same lines whatever the path', () => {
    const { drag } = dragOf()
    drag.track(-80, 10, 0)

    expect(drag.releasedGrade(80)).toBe(Rating.Good)
    expect(drag.releasedGrade(-80)).toBe(Rating.Again)
  })
})

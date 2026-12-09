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

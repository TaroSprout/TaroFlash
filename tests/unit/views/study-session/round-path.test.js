import { describe, test, expect } from 'vite-plus/test'
import {
  SIDE_SCALE,
  centreLineOf,
  centredIndexOf,
  currentIndexOf,
  returnIndexOf,
  returnPathOf,
  roundPathOf,
  scaleAt,
  stopMotionOf
} from '@/views/study-session/session-round/round-path'

const FRESH = { stage: 1, rounds: [] }

const MID_RUN = {
  stage: 3,
  rounds: [
    { stage: 1, score: 1340.7, target: 1200.2 },
    { stage: 2, score: 2999.6, target: 2500.9 }
  ]
}

describe('roundPathOf', () => {
  test('lays a fresh run out as the current round, then a locked one', () => {
    expect(roundPathOf(FRESH, 900)).toEqual([
      { kind: 'current', stage: 1, target: 900 },
      { kind: 'locked', stage: 2 }
    ])
  })

  test("lays a run's finished rounds before its current and locked rounds, each at its stage", () => {
    expect(roundPathOf(MID_RUN, 3200)).toEqual([
      { kind: 'finished', stage: 1, score: 1340, target: 1200 },
      { kind: 'finished', stage: 2, score: 2999, target: 2500 },
      { kind: 'current', stage: 3, target: 3200 },
      { kind: 'locked', stage: 4 }
    ])
  })

  test('floors the current target', () => {
    expect(roundPathOf(FRESH, 987.6)[0]).toEqual({ kind: 'current', stage: 1, target: 987 })
  })

  test('keeps a missing target missing', () => {
    expect(roundPathOf(FRESH, null)[0]).toEqual({ kind: 'current', stage: 1, target: null })
  })
})

describe('currentIndexOf', () => {
  test('finds the current stop', () => {
    expect(currentIndexOf(roundPathOf(MID_RUN, 1))).toBe(2)
  })

  test('falls back to the first stop when none is current', () => {
    expect(currentIndexOf([{ kind: 'locked', stage: 2 }])).toBe(0)
  })
})

describe('scaleAt', () => {
  test.each([
    [0, 1],
    [1, SIDE_SCALE],
    [0.5, 1 - (1 - SIDE_SCALE) / 2]
  ])('at distance %d', (distance, scale) => {
    expect(scaleAt(distance)).toBeCloseTo(scale)
  })

  test.each([
    [-1, 1],
    [3, SIDE_SCALE]
  ])('clamps distance %d', (distance, scale) => {
    expect(scaleAt(distance)).toBeCloseTo(scale)
  })
})

describe('centredIndexOf', () => {
  test.each([
    [0, 0],
    [140, 0],
    [160, 1],
    [600, 2],
    [5000, 3],
    [-200, 0]
  ])('scroll %d → stop %d', (scroll_left, index) => {
    expect(centredIndexOf(scroll_left, 300, 4)).toBe(index)
  })

  test('answers the first stop with no pitch or no stops', () => {
    expect(centredIndexOf(500, 0, 4)).toBe(0)
    expect(centredIndexOf(500, 300, 0)).toBe(0)
  })
})

describe('centreLineOf', () => {
  test('sits at the middle of the width when the pads match', () => {
    expect(centreLineOf(400, 20, 20)).toBe(200)
  })

  test('sits at the middle of the span between unequal pads', () => {
    expect(centreLineOf(466, 14, 98)).toBe(191)
  })

  test('sits at half the width with no pads', () => {
    expect(centreLineOf(390, 0, 0)).toBe(195)
  })
})

describe('returnPathOf', () => {
  const BEFORE = { stage: 2, rounds: [{ stage: 1, score: 120, target: 100 }] }
  const FINISHED = { stage: 2, score: 250.8, target: 200.4, cleared: true }
  const AFTER = {
    stage: 3,
    rounds: [...BEFORE.rounds, { stage: 2, score: 250.8, target: 200.4 }]
  }

  function returning(beat) {
    return { climb: BEFORE, finished: FINISHED, beat }
  }

  test.each(['arriving', 'shaking', 'shaken'])(
    'shows the finished round as current while %s',
    (beat) => {
      expect(returnPathOf(returning(beat), AFTER, 500)).toEqual([
        { kind: 'finished', stage: 1, score: 120, target: 100 },
        { kind: 'current', stage: 2, target: 200 },
        { kind: 'locked', stage: 3 },
        { kind: 'locked', stage: 4 }
      ])
    }
  )

  test.each(['stamping', 'stamped', 'gliding'])(
    'stamps the finished round with its score, keeping the next one locked, while %s',
    (beat) => {
      expect(returnPathOf(returning(beat), AFTER, 500)).toEqual([
        { kind: 'finished', stage: 1, score: 120, target: 100 },
        { kind: 'finished', stage: 2, score: 250, target: 200 },
        { kind: 'locked', stage: 3 },
        { kind: 'locked', stage: 4 }
      ])
    }
  )

  test('keeps the same stops through the stamp, so no card remounts', () => {
    const arriving = returnPathOf(returning('arriving'), AFTER, 500)
    const stamped = returnPathOf(returning('stamped'), AFTER, 500)

    expect(stamped).toHaveLength(arriving.length)
  })

  test('keeps the same stops into the reveal, so no card pops in after the glide', () => {
    const gliding = returnPathOf(returning('gliding'), AFTER, 500)
    const revealing = returnPathOf(returning('revealing'), AFTER, 500)

    expect(revealing).toHaveLength(gliding.length)
  })

  test('reveals the live run, the next round current with a new locked one after it', () => {
    expect(returnPathOf(returning('revealing'), AFTER, 500)).toEqual(roundPathOf(AFTER, 500))
  })

  test('indexes the returning card at the end of the finished rounds before it', () => {
    expect(returnIndexOf(returning('arriving'))).toBe(1)
  })
})

describe('stopMotionOf', () => {
  const RETURNING = { climb: FRESH, finished: { stage: 1, score: 5, target: 4, cleared: true } }

  test('stamps the returning card while stamping', () => {
    const returning = { ...RETURNING, beat: 'stamping' }

    expect(stopMotionOf(returning, 0)).toBe('stamp')
    expect(stopMotionOf(returning, 1)).toBeNull()
  })

  test('flips the next card while revealing', () => {
    const returning = { ...RETURNING, beat: 'revealing' }

    expect(stopMotionOf(returning, 1)).toBe('flip')
    expect(stopMotionOf(returning, 0)).toBeNull()
  })

  test('moves nothing outside a return', () => {
    expect(stopMotionOf(null, 0)).toBeNull()
  })
})

import { describe, test, expect } from 'vite-plus/test'
import { roundPathOf } from '@/views/study-session/session-round/round-path'
import {
  returnIndexOf,
  returnPathOf,
  stopMotionOf
} from '@/views/study-session/session-round/round-return-path'

const FRESH = { stage: 1, rounds: [] }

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

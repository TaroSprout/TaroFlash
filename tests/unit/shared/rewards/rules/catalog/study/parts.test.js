import { describe, expect, test } from 'vite-plus/test'
import { firstPasses, isPass, sessionBucket } from '@shared/rewards/rules/catalog/study/parts.ts'
import { E1, E2, E3, E4, ev, finished, rated } from '../../../fixtures.js'

describe('isPass', () => {
  test('only Again fails', () => {
    expect(isPass(ev(rated(E1, 'c', 's1', 1)))).toBe(false)
    expect([2, 3, 4].every((rating) => isPass(ev(rated(E1, 'c', 's1', rating))))).toBe(true)
  })
})

describe('firstPasses', () => {
  test('keeps the first pass per card, skipping earlier fails', () => {
    const events = [
      ev(rated(E1, 'a', 's1', 1)),
      ev(rated(E2, 'a', 's1', 3)),
      ev(rated(E3, 'a', 's1', 4)),
      ev(rated(E4, 'b', 's1', 1))
    ]

    expect(firstPasses(events).map(({ id }) => id)).toEqual([E2])
  })

  test('ignores session events', () => {
    expect(firstPasses([ev(finished(E1))])).toEqual([])
  })
})

describe('sessionBucket', () => {
  test('keys the bucket by the payload session id', () => {
    expect(sessionBucket({ session_id: 's9' })).toBe('session:s9')
  })
})

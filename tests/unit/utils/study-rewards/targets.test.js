import { describe, test, expect } from 'vite-plus/test'
import {
  hotStreakTarget,
  passClipThresholds,
  seedOf,
  seededRandom
} from '@/utils/study-rewards/targets'

const SESSION_IDS = Array.from({ length: 200 }, (_, index) => `session-${index}`)

function gapsOf(thresholds) {
  return thresholds.map((threshold, index) => threshold - (thresholds[index - 1] ?? 0))
}

describe('seedOf', () => {
  test('is stable for the same text', () => {
    expect(seedOf('s1')).toBe(seedOf('s1'))
  })

  test('differs across texts', () => {
    expect(seedOf('s1')).not.toBe(seedOf('s2'))
  })

  test('is an unsigned 32-bit integer', () => {
    const seed = seedOf('a longer session id')

    expect(Number.isInteger(seed)).toBe(true)
    expect(seed).toBeGreaterThanOrEqual(0)
    expect(seed).toBeLessThan(2 ** 32)
  })
})

describe('seededRandom', () => {
  test('replays the same sequence from the same seed', () => {
    const first = seededRandom(42)
    const second = seededRandom(42)

    const a = [first(), first(), first()]
    const b = [second(), second(), second()]

    expect(a).toEqual(b)
  })

  test('stays within [0, 1)', () => {
    const random = seededRandom(7)
    const values = Array.from({ length: 1000 }, () => random())

    expect(values.every((value) => value >= 0 && value < 1)).toBe(true)
  })
})

describe('passClipThresholds', () => {
  test('rolls the same thresholds for the same session', () => {
    expect(passClipThresholds('s1', 60)).toEqual(passClipThresholds('s1', 60))
  })

  test('lists only the thresholds the pass count has reached', () => {
    const all = passClipThresholds('s1', 60)
    const [first, second] = all

    expect(passClipThresholds('s1', first - 1)).toEqual([])
    expect(passClipThresholds('s1', first)).toEqual([first])
    expect(passClipThresholds('s1', second)).toEqual([first, second])
  })

  test('a longer count extends the same thresholds rather than re-rolling them', () => {
    const short = passClipThresholds('s1', 20)
    const long = passClipThresholds('s1', 60)

    expect(long.slice(0, short.length)).toEqual(short)
  })

  test('every gap is between 5 and 9 passes', () => {
    const gaps = SESSION_IDS.flatMap((id) => gapsOf(passClipThresholds(id, 100)))

    expect(Math.min(...gaps)).toBe(5)
    expect(Math.max(...gaps)).toBe(9)
  })

  test('re-rolls the gap after each clip', () => {
    const gaps = gapsOf(passClipThresholds('s1', 100))

    expect(new Set(gaps).size).toBeGreaterThan(1)
  })
})

describe('hotStreakTarget', () => {
  test('rolls the same target for the same session', () => {
    expect(hotStreakTarget('s1')).toBe(hotStreakTarget('s1'))
  })

  test('every target is between 6 and 10 passes and the full range is reached', () => {
    const targets = SESSION_IDS.map((id) => hotStreakTarget(id))

    expect(new Set(targets)).toEqual(new Set([6, 7, 8, 9, 10]))
  })
})

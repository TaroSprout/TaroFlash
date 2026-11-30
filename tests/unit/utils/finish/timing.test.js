import { describe, test, expect } from 'vite-plus/test'
import { SWEEP_EASE, SWEEP_REST, cubicBezier, seconds, sweepAt } from '@/utils/finish/timing'

const TIMING = { duration: 1, ease: SWEEP_EASE, rest: SWEEP_REST }

describe('cubicBezier', () => {
  test('pins the endpoints and clamps outside 0..1', () => {
    const ease = cubicBezier(0.45, 0, 0.25, 1)

    expect(ease(0)).toBeCloseTo(0)
    expect(ease(1)).toBeCloseTo(1)
    expect(ease(-1)).toBeCloseTo(0)
    expect(ease(2)).toBeCloseTo(1)
  })

  test('a linear curve returns its input', () => {
    const linear = cubicBezier(1 / 3, 1 / 3, 2 / 3, 2 / 3)

    expect(linear(0.25)).toBeCloseTo(0.25, 4)
    expect(linear(0.7)).toBeCloseTo(0.7, 4)
  })

  test('rises monotonically', () => {
    const ease = cubicBezier(0.45, 0, 0.25, 1)
    const samples = [0, 0.2, 0.4, 0.6, 0.8, 1].map(ease)

    samples.slice(1).forEach((value, i) => expect(value).toBeGreaterThan(samples[i]))
  })
})

describe('sweepAt', () => {
  test('rests off the right edge when no sweep runs', () => {
    expect(sweepAt(null, 0, TIMING)).toBe(SWEEP_REST)
  })

  test('waits off the left edge until the delay passes', () => {
    expect(sweepAt(0.1, 0.3, TIMING)).toBeCloseTo(-SWEEP_REST)
  })

  test('crosses the card and lands back at rest', () => {
    expect(sweepAt(0.8, 0.3, TIMING)).toBeGreaterThan(-SWEEP_REST)
    expect(sweepAt(0.8, 0.3, TIMING)).toBeLessThan(SWEEP_REST)
    expect(sweepAt(5, 0.3, TIMING)).toBeCloseTo(SWEEP_REST)
  })
})

describe('seconds', () => {
  test('reads seconds and milliseconds', () => {
    expect(seconds('0.35s')).toBe(0.35)
    expect(seconds(' 200ms ')).toBe(0.2)
  })

  test('reads an empty or garbage value as zero', () => {
    expect(seconds('')).toBe(0)
    expect(seconds('soon')).toBe(0)
  })
})

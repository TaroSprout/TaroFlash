import { describe, test, expect } from 'vite-plus/test'
import { sparkSamples } from '@/game/music/instruments/spark'

describe('a spark', () => {
  test.each([0, 1, 2, 3])('clip %i lasts 0.06 seconds and peaks at 0.6', (clip) => {
    const samples = sparkSamples(clip)
    const peak = Math.max(...samples.map(Math.abs))

    expect(samples.length).toBe(2646)
    expect(peak).toBeCloseTo(0.6)
  })
})

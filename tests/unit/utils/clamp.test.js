import { describe, test, expect } from 'vite-plus/test'
import { clamp } from '@/utils/clamp'

describe('clamp', () => {
  test.each([
    ['below the range', -3, 0],
    ['inside the range', 4, 4],
    ['above the range', 12, 10]
  ])('holds a value %s to the range', (_, value, held) => {
    expect(clamp(value, 0, 10)).toBe(held)
  })
})

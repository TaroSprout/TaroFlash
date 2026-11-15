import { describe, test, expect } from 'vite-plus/test'
import { clampParagraph, contiguousRun } from '@/views/reader/composables/paragraph-run'

function mapOf(...positions) {
  return new Map(positions.map((position) => [position, { position }]))
}

function positionsOf(run) {
  return run.map((geometry) => geometry.position)
}

describe('clampParagraph', () => {
  test('returns 0 for an empty book', () => {
    expect(clampParagraph(5, 0)).toBe(0)
  })

  test('keeps an in-range index', () => {
    expect(clampParagraph(3, 10)).toBe(3)
  })

  test('raises a negative index to 0', () => {
    expect(clampParagraph(-4, 10)).toBe(0)
  })

  test('lowers an index past the end to the last paragraph', () => {
    expect(clampParagraph(99, 10)).toBe(9)
  })

  test('treats NaN as 0', () => {
    expect(clampParagraph(Number.NaN, 10)).toBe(0)
  })

  test('treats Infinity as 0', () => {
    expect(clampParagraph(Number.POSITIVE_INFINITY, 10)).toBe(0)
  })
})

describe('contiguousRun', () => {
  test('returns nothing when nothing is measured', () => {
    expect(contiguousRun(new Map(), 0, 10)).toEqual([])
  })

  test('returns the whole block around a measured anchor, in order', () => {
    const run = contiguousRun(mapOf(2, 3, 4, 5, 9), 3, 10)

    expect(positionsOf(run)).toEqual([2, 3, 4, 5])
  })

  test('stops at a gap on either side of the anchor', () => {
    const run = contiguousRun(mapOf(0, 1, 3, 4, 6), 4, 10)

    expect(positionsOf(run)).toEqual([3, 4])
  })

  test('an unmeasured anchor falls back to the nearest measured paragraph ahead', () => {
    const run = contiguousRun(mapOf(5, 6, 0), 4, 10)

    expect(positionsOf(run)).toEqual([5, 6])
  })

  test('an unmeasured anchor falls back to the nearest measured paragraph behind', () => {
    const run = contiguousRun(mapOf(1, 2, 8), 3, 10)

    expect(positionsOf(run)).toEqual([1, 2])
  })

  test('prefers the paragraph ahead when both sides are equally near', () => {
    const run = contiguousRun(mapOf(2, 4), 3, 10)

    expect(positionsOf(run)).toEqual([4])
  })

  test('an out-of-range anchor clamps onto the book', () => {
    const run = contiguousRun(mapOf(8, 9), 50, 10)

    expect(positionsOf(run)).toEqual([8, 9])
  })

  test('returns nothing when no measured paragraph falls inside the book total', () => {
    expect(contiguousRun(mapOf(40), 0, 3)).toEqual([])
  })
})

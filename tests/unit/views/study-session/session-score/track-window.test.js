import { describe, test, expect } from 'vite-plus/test'
import { fitWindow, fullWindow, windowedAt } from '@/views/study-session/session-score/track-window'

function mark(at, width = 40) {
  return { at, width }
}

function fit(marks, overrides = {}) {
  return fitWindow({ marks, track_px: 400, span: 1.25, target_at: 1, gap_px: 0, ...overrides })
}

describe('fullWindow', () => {
  test('spans the whole track', () => {
    expect(fullWindow(1.5)).toEqual({ from: 0, to: 1.5 })
  })
})

describe('fitWindow', () => {
  test('keeps the full window when no labels collide', () => {
    expect(fit([mark(1), mark(1.25)])).toEqual({ from: 0, to: 1.25 })
  })

  test('crops the left just enough for a crowded tail to clear', () => {
    const window = fit([mark(1), mark(1.1), mark(1.2)])

    expect(window.to).toBe(1.25)
    expect(window.from).toBeCloseTo(0.25)
    expect(windowedAt(1.1, window) - windowedAt(1, window)).toBeCloseTo(40 / 400)
  })

  test('adds the gap to the room each pair needs', () => {
    const window = fit([mark(1), mark(1.1)], { gap_px: 10 })

    expect(window.from).toBeCloseTo(1.25 - (0.1 * 400) / 50)
  })

  test('never crops the target label past the left edge', () => {
    const window = fit([mark(1, 100), mark(1.01, 100)], { track_px: 200 })
    const left_edge = windowedAt(1, window) * 200 - 50

    expect(left_edge).toBeCloseTo(0)
  })

  test('ignores marks that sit on the same spot, leaving them to the rank rule', () => {
    const window = fit([mark(1), mark(1.1), mark(1.1)])

    expect(window.from).toBeCloseTo(0.25)
  })

  test('stays full far over the target once the labels already clear', () => {
    expect(fit([mark(1), mark(1.5), mark(3)], { span: 3 })).toEqual({ from: 0, to: 3 })
  })

  test('stays full for a track that ends at the target', () => {
    expect(fit([mark(1), mark(0.75), mark(0.8)], { span: 1 })).toEqual({ from: 0, to: 1 })
  })

  test('stays full until the labels are measured', () => {
    expect(fit([mark(1, 0), mark(1.1, 0)])).toEqual({ from: 0, to: 1.25 })
  })

  test('stays full with fewer than two marks', () => {
    expect(fit([mark(1)])).toEqual({ from: 0, to: 1.25 })
  })
})

describe('windowedAt', () => {
  test('maps a reach linearly into the window', () => {
    expect(windowedAt(1, { from: 0.5, to: 1.5 })).toBe(0.5)
    expect(windowedAt(1.5, { from: 0.5, to: 1.5 })).toBe(1)
  })
})

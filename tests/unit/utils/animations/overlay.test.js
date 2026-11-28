import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'

const { mockTo, mockFromTo, mockIsTweening, mockTimeScale } = vi.hoisted(() => ({
  mockTo: vi.fn(() => ({})),
  mockFromTo: vi.fn(() => ({})),
  mockIsTweening: vi.fn(() => false),
  mockTimeScale: vi.fn(() => 1)
}))

vi.mock('gsap', () => ({
  gsap: {
    to: mockTo,
    fromTo: mockFromTo,
    isTweening: mockIsTweening,
    globalTimeline: { timeScale: mockTimeScale }
  }
}))

import { playEnter, playLeave } from '@/utils/animations/overlay'

const makeEl = () => document.createElement('div')

describe('overlay animations', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockIsTweening.mockReturnValue(false)
    mockTimeScale.mockReturnValue(1)
  })

  describe('playEnter dispatch', () => {
    test('routes the pop kind to the popup enter motion', () => {
      playEnter(makeEl(), 'pop', false)

      const [, from, to] = mockFromTo.mock.calls[0]
      expect(from).toEqual({ scale: 0.8, opacity: 0 })
      expect(to).toMatchObject({ scale: 1, opacity: 1, ease: 'spring' })
    })

    test('routes the rise kind at a sheet to the sheet enter motion', () => {
      playEnter(makeEl(), 'rise', true)

      const [, from, to] = mockFromTo.mock.calls[0]
      expect(from).toEqual({ translateY: '100%' })
      expect(to).toMatchObject({ translateY: 0 })
    })

    test('the pop kind wins over the sheet flag, as a full-bleed sheet pops', () => {
      playEnter(makeEl(), 'pop', true)

      const [, from] = mockFromTo.mock.calls[0]
      expect(from).toEqual({ scale: 0.8, opacity: 0 })
    })

    test('routes the rise kind off a sheet to the dialog enter motion', () => {
      playEnter(makeEl(), 'rise', false)

      const [, from, to] = mockFromTo.mock.calls[0]
      expect(from).toEqual({ translateY: '200px', opacity: 0 })
      expect(to).toMatchObject({ translateY: 0, opacity: 1, ease: 'out-strong' })
    })

    test('holds a settle delay before the enter starts', () => {
      playEnter(makeEl(), 'rise', false)

      expect(mockFromTo.mock.calls[0][2].delay).toBeGreaterThan(0)
    })

    test('holds the settle delay on real seconds, untouched by the tier time scale', () => {
      playEnter(makeEl(), 'rise', false)
      const unscaled = mockFromTo.mock.calls[0][2].delay

      mockTimeScale.mockReturnValue(2)
      playEnter(makeEl(), 'rise', false)

      expect(mockFromTo.mock.calls[1][2].delay).toBeCloseTo(unscaled * 2)
    })
  })

  describe('playLeave dispatch', () => {
    test('routes the pop kind to the popup leave motion', () => {
      playLeave(makeEl(), 'pop', false)

      expect(mockFromTo).not.toHaveBeenCalled()
      expect(mockTo.mock.calls[0][1]).toMatchObject({ scale: 0.8, opacity: 0 })
    })

    test('routes the rise kind at a sheet to the sheet leave motion', () => {
      playLeave(makeEl(), 'rise', true)

      expect(mockTo.mock.calls[0][1]).toMatchObject({ translateY: '100%' })
    })

    test('routes the rise kind off a sheet to the dialog leave motion', () => {
      playLeave(makeEl(), 'rise', false)

      expect(mockTo.mock.calls[0][1]).toMatchObject({ translateY: '200px', opacity: 0 })
    })
  })

  describe('enter clears the settled transform, leave keeps it', () => {
    test.each([
      ['dialog', 'rise', false],
      ['sheet', 'rise', true],
      ['popup', 'pop', false]
    ])('%s enter clears transform/opacity on completion', (_name, kind, is_sheet) => {
      playEnter(makeEl(), kind, is_sheet)

      expect(mockFromTo.mock.calls[0][2].clearProps).toBe('transform,opacity')
    })

    test.each([
      ['dialog', 'rise', false],
      ['sheet', 'rise', true],
      ['popup', 'pop', false]
    ])('%s leave keeps its transform on completion', (_name, kind, is_sheet) => {
      playLeave(makeEl(), kind, is_sheet)

      expect(mockTo.mock.calls[0][1]).not.toHaveProperty('clearProps')
    })
  })

  describe('re-triggering mid-flight takes over instead of stacking a second copy', () => {
    test('playEnter tweens from live values with overwrite auto when already tweening', () => {
      mockIsTweening.mockReturnValue(true)

      playEnter(makeEl(), 'rise', false)

      expect(mockFromTo).not.toHaveBeenCalled()
      expect(mockTo.mock.calls[0][1]).toMatchObject({
        translateY: 0,
        opacity: 1,
        overwrite: 'auto'
      })
    })

    test('playLeave tweens from live values with overwrite auto', () => {
      playLeave(makeEl(), 'rise', false)

      expect(mockTo.mock.calls[0][1]).toMatchObject({
        translateY: '200px',
        opacity: 0,
        overwrite: 'auto'
      })
    })
  })

  test('returns the tween it starts', () => {
    const tween = {}
    mockFromTo.mockReturnValueOnce(tween)

    expect(playEnter(makeEl(), 'rise', false)).toBe(tween)
  })
})

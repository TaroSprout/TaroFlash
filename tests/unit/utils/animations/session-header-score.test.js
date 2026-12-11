import { describe, test, expect, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import {
  bankScore,
  countScore,
  popCount,
  popFortune,
  popLanding
} from '@/utils/animations/session-header-score'

afterEach(() => {
  gsap.globalTimeline.clear()
})

describe('countScore', () => {
  test('ticks once per whole number crossed, in order', () => {
    const onTick = vi.fn()
    const tween = countScore(12.4, 15.2, onTick)

    tween.progress(1)

    expect(onTick.mock.calls).toEqual([[13], [14], [15]])
  })

  test('ticks nothing when no whole number is crossed', () => {
    const onTick = vi.fn()
    const tween = countScore(3.1, 3.9, onTick)

    tween.progress(1)

    expect(onTick).not.toHaveBeenCalled()
  })

  test('steps a large count in tidy chunks, landing on the total', () => {
    const onTick = vi.fn()
    const tween = countScore(0, 300, onTick)

    tween.progress(1)

    expect(onTick.mock.calls.flat()).toEqual([50, 100, 150, 200, 250, 300])
  })

  test('steps on round numbers and lands on an uneven total', () => {
    const onTick = vi.fn()
    const tween = countScore(3, 40, onTick)

    tween.progress(1)

    expect(onTick.mock.calls.flat()).toEqual([5, 10, 15, 20, 25, 30, 35, 40])
  })

  test('never ticks more than ten times', () => {
    const onTick = vi.fn()
    const tween = countScore(5, 105, onTick)

    tween.progress(1)

    expect(onTick.mock.calls.length).toBeLessThanOrEqual(10)
    expect(onTick.mock.calls.at(-1)).toEqual([105])
  })

  test('ticks the first step as soon as the count starts', () => {
    const onTick = vi.fn()
    const tween = countScore(0, 300, onTick)

    tween.progress(0.01)

    expect(onTick.mock.calls).toEqual([[50]])
  })

  test('ticks as it goes, not all at the end', () => {
    const onTick = vi.fn()
    const tween = countScore(0, 10, onTick)

    tween.progress(0.2)

    expect(onTick.mock.calls.length).toBeGreaterThan(0)
    expect(onTick.mock.calls.length).toBeLessThan(10)
  })
})

describe('popLanding', () => {
  test('pops bigger than a step', () => {
    const step = document.createElement('span')
    const landing = document.createElement('span')

    popCount(step).progress(0.4)
    popLanding(landing).progress(0.4)

    expect(gsap.getProperty(landing, 'scale')).toBeGreaterThan(gsap.getProperty(step, 'scale'))
  })
})

describe('popFortune', () => {
  test('pops once per tenth, in order', () => {
    const onPop = vi.fn()
    const timeline = popFortune(document.createElement('div'), 3, onPop)

    timeline.progress(1)

    expect(onPop.mock.calls).toEqual([[0], [1], [2]])
  })

  test('chains the pops one after another', () => {
    const onPop = vi.fn()
    const timeline = popFortune(document.createElement('div'), 2, onPop)

    timeline.progress(0.4)

    expect(onPop.mock.calls).toEqual([[0]])
  })

  test('pops nothing when Fortune holds', () => {
    expect(popFortune(document.createElement('div'), 0, vi.fn()).duration()).toBe(0)
  })
})

describe('bankScore', () => {
  function targets() {
    return { points: document.createElement('span'), fortune: document.createElement('span') }
  }

  function hooks() {
    return { onPoints: vi.fn(), onFortune: vi.fn() }
  }

  test('counts the points up to the banked score', () => {
    const banked = hooks()
    const timeline = bankScore(
      { from: { points: 3, fortune: 1 }, to: { points: 6, fortune: 1 } },
      targets(),
      banked
    )

    timeline.progress(1)

    expect(banked.onPoints.mock.calls).toEqual([[4], [5], [6]])
  })

  test('steps Fortune a tenth per pop and lands on the banked Fortune', () => {
    const banked = hooks()
    const timeline = bankScore(
      { from: { points: 0, fortune: 1 }, to: { points: 0, fortune: 1.3 } },
      targets(),
      banked
    )

    timeline.progress(1)

    expect(banked.onFortune.mock.calls).toEqual([[1.1], [1.2], [1.3]])
  })

  test('steps Fortune down a tenth per pop when it drops', () => {
    const banked = hooks()
    const timeline = bankScore(
      { from: { points: 0, fortune: 1.4 }, to: { points: 0, fortune: 1.2 } },
      targets(),
      banked
    )

    timeline.progress(1)

    expect(banked.onFortune.mock.calls).toEqual([[1.3], [1.2]])
  })
})

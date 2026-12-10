import { describe, test, expect, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import {
  SWEEP_STEP,
  bankScore,
  countScore,
  popFortune,
  sweepLoadout
} from '@/utils/animations/session-header-score'

function slot(fires) {
  return {
    card: document.createElement('div'),
    floater: document.createElement('span'),
    fires
  }
}

afterEach(() => {
  gsap.globalTimeline.clear()
})

describe('sweepLoadout', () => {
  test('gives a quiet slot a silent beat of its own', () => {
    const timeline = sweepLoadout([slot(false), slot(false), slot(false)])

    expect(timeline.duration()).toBeCloseTo(3 * SWEEP_STEP)
  })

  test('bumps a firing card and drifts its floater at its own slot', () => {
    const quiet = slot(false)
    const firing = slot(true)
    const timeline = sweepLoadout([quiet, firing])

    timeline.progress((SWEEP_STEP + 0.05) / timeline.duration())

    expect(firing.card.style.transform).not.toBe('')
    expect(Number(firing.floater.style.opacity)).toBeGreaterThan(0)
    expect(quiet.card.style.transform).toBe('')
    expect(quiet.floater.style.opacity).toBe('')
  })

  test('leaves a firing slot untouched before its beat', () => {
    const firing = slot(true)
    const timeline = sweepLoadout([slot(false), firing])

    timeline.progress((SWEEP_STEP - 0.05) / timeline.duration())

    expect(firing.card.style.transform).toBe('')
  })

  test('sweeps an empty loadout in no time', () => {
    expect(sweepLoadout([]).duration()).toBe(0)
  })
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

  test('ticks as it goes, not all at the end', () => {
    const onTick = vi.fn()
    const tween = countScore(0, 10, onTick)

    tween.progress(0.2)

    expect(onTick.mock.calls.length).toBeGreaterThan(0)
    expect(onTick.mock.calls.length).toBeLessThan(10)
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

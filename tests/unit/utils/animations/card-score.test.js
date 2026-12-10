import { describe, test, expect, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import {
  CARD_SCORE_FADE,
  cardScoreEnter,
  cardScoreLeave,
  SWEEP_STEP,
  sweepCardScore
} from '@/utils/animations/card-score'
import { BUMP_RISE } from '@/utils/animations/count-bump'

const BASE = { points: 0, fortune: 0 }

function slot(firing = 0) {
  return {
    card: document.createElement('div'),
    floater: document.createElement('span'),
    fires: firing > 0,
    firing
  }
}

function label() {
  return { points: document.createElement('span'), fortune: document.createElement('span') }
}

function hooks() {
  return { onPoints: vi.fn(), onFortune: vi.fn(), onFire: vi.fn() }
}

afterEach(() => {
  gsap.globalTimeline.clear()
})

describe('the card score fade', () => {
  test('fades the label in over the named fade', () => {
    const el = document.createElement('div')
    const tween = cardScoreEnter(el)

    expect(tween.duration()).toBe(CARD_SCORE_FADE)

    tween.progress(1)

    expect(el.style.opacity).toBe('1')
  })

  test('fades the label out over the named fade', () => {
    const el = document.createElement('div')
    const tween = cardScoreLeave(el)

    tween.progress(1)

    expect(tween.duration()).toBe(CARD_SCORE_FADE)
    expect(el.style.opacity).toBe('0')
  })
})

describe('sweepCardScore', () => {
  test('starts once the label has faded in and gives a quiet slot a beat of its own', () => {
    const slots = [slot(), slot(), slot()]
    const timeline = sweepCardScore({ slots, base: BASE }, label(), hooks())

    expect(timeline.duration()).toBeCloseTo(CARD_SCORE_FADE + 3 * SWEEP_STEP)
  })

  test('bumps only a firing slot, leaving a quiet one still', () => {
    const quiet = slot()
    const firing = slot(0.1)
    const timeline = sweepCardScore({ slots: [quiet, firing], base: BASE }, label(), hooks())

    timeline.time(CARD_SCORE_FADE + 0.05)

    expect(quiet.card.style.transform).toBe('')
    expect(firing.card.style.transform).toBe('')

    timeline.time(CARD_SCORE_FADE + SWEEP_STEP + 0.05)

    expect(quiet.card.style.transform).toBe('')
    expect(firing.card.style.transform).not.toBe('')
  })

  test('fires each firing slot one rung up the ladder as it pops', () => {
    const counted = hooks()
    const slots = [slot(0.1), slot(), slot(0.2)]
    const timeline = sweepCardScore({ slots, base: BASE }, label(), counted)

    timeline.time(CARD_SCORE_FADE + 0.05)

    expect(counted.onFire.mock.calls).toEqual([])

    timeline.time(CARD_SCORE_FADE + 0.1)

    expect(counted.onFire.mock.calls).toEqual([[0]])

    timeline.progress(1)

    expect(counted.onFire.mock.calls).toEqual([[0], [1]])
  })

  test('counts the points up from zero before the sweep reaches a slot', () => {
    const counted = hooks()
    const firing = slot(0.1)
    const base = { points: 5, fortune: 0 }
    const timeline = sweepCardScore({ slots: [firing], base }, label(), counted)

    timeline.time(CARD_SCORE_FADE + 0.05)

    expect(firing.card.style.transform).toBe('')

    timeline.progress(1)

    expect(counted.onPoints.mock.calls).toEqual([[1], [2], [3], [4], [5]])
    expect(counted.onFortune.mock.calls).toEqual([[0.1]])
    expect(timeline.duration()).toBeGreaterThan(CARD_SCORE_FADE + SWEEP_STEP)
  })

  test('starts Fortune from its base', () => {
    const counted = hooks()
    const base = { points: 0, fortune: 0.3 }
    const timeline = sweepCardScore({ slots: [slot(0.1)], base }, label(), counted)

    timeline.progress(1)

    expect(counted.onFortune.mock.calls).toEqual([[0.4]])
  })

  test('a firing slot drifts its floater and counts its Fortune onto the label', () => {
    const firing = slot(0.2)
    const counted = hooks()
    const timeline = sweepCardScore({ slots: [firing], base: BASE }, label(), counted)

    timeline.time(CARD_SCORE_FADE + BUMP_RISE + 0.05)

    expect(Number(firing.floater.style.opacity)).toBeGreaterThan(0)
    expect(firing.floater.style.transform).toMatch(/,\s*-\d/)

    timeline.progress(1)

    expect(counted.onFortune.mock.calls).toEqual([[0.1], [0.2]])
    expect(counted.onPoints).not.toHaveBeenCalled()
  })

  test('keeps a floater hidden until its slot pops', () => {
    const quiet = slot()
    const firing = slot(0.2)
    const timeline = sweepCardScore({ slots: [quiet, firing], base: BASE }, label(), hooks())
    const peak = CARD_SCORE_FADE + SWEEP_STEP + BUMP_RISE

    timeline.time(0)

    expect(firing.floater.style.opacity).toBe('')

    timeline.time(peak - 0.01)

    expect(firing.floater.style.opacity).toBe('')

    timeline.time(peak + 0.01)

    expect(Number(firing.floater.style.opacity)).toBeGreaterThan(0)
  })

  test('carries the running Fortune from one firing slot to the next', () => {
    const counted = hooks()
    const slots = [slot(0.1), slot(), slot(0.2)]
    const timeline = sweepCardScore({ slots, base: BASE }, label(), counted)

    timeline.progress(1)

    expect(counted.onFortune.mock.calls).toEqual([[0.1], [0.2], [0.3]])
  })

  test('holds the next slot until the firing count is done', () => {
    const firing = slot(0.3)
    const next = slot(0.1)
    const timeline = sweepCardScore({ slots: [firing, next], base: BASE }, label(), hooks())

    timeline.time(CARD_SCORE_FADE + SWEEP_STEP + 0.05)

    expect(next.card.style.transform).toBe('')
    expect(timeline.duration()).toBeGreaterThan(CARD_SCORE_FADE + 2 * SWEEP_STEP)
  })

  test('an empty loadout only waits out the fade', () => {
    const timeline = sweepCardScore({ slots: [], base: BASE }, label(), hooks())

    expect(timeline.duration()).toBeCloseTo(CARD_SCORE_FADE)
  })
})

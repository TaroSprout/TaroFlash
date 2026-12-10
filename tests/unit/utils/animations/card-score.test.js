import { describe, test, expect, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import {
  CARD_SCORE_FADE,
  cardScoreEnter,
  cardScoreLeave,
  SWEEP_STEP,
  sweepCardScore
} from '@/utils/animations/card-score'

const FROM = { points: 40, fortune: 0 }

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
  return { onPoints: vi.fn(), onFortune: vi.fn() }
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
    const timeline = sweepCardScore({ slots, from: FROM }, label(), hooks())

    expect(timeline.duration()).toBeCloseTo(CARD_SCORE_FADE + 3 * SWEEP_STEP)
  })

  test('bumps every slot on its own beat', () => {
    const quiet = slot()
    const next = slot()
    const timeline = sweepCardScore({ slots: [quiet, next], from: FROM }, label(), hooks())

    timeline.time(CARD_SCORE_FADE + 0.05)

    expect(quiet.card.style.transform).not.toBe('')
    expect(next.card.style.transform).toBe('')

    timeline.time(CARD_SCORE_FADE + SWEEP_STEP + 0.05)

    expect(next.card.style.transform).not.toBe('')
  })

  test('a firing slot drifts its floater and counts its Fortune onto the label', () => {
    const firing = slot(0.2)
    const counted = hooks()
    const timeline = sweepCardScore({ slots: [firing], from: FROM }, label(), counted)

    timeline.time(CARD_SCORE_FADE + 0.05)

    expect(Number(firing.floater.style.opacity)).toBeGreaterThan(0)
    expect(firing.floater.style.transform).toMatch(/,\s*-\d/)

    timeline.progress(1)

    expect(counted.onFortune.mock.calls).toEqual([[0.1], [0.2]])
    expect(counted.onPoints).not.toHaveBeenCalled()
  })

  test('carries the running Fortune from one firing slot to the next', () => {
    const counted = hooks()
    const slots = [slot(0.1), slot(), slot(0.2)]
    const timeline = sweepCardScore({ slots, from: FROM }, label(), counted)

    timeline.progress(1)

    expect(counted.onFortune.mock.calls).toEqual([[0.1], [0.2], [0.3]])
  })

  test('holds the next slot until the firing count is done', () => {
    const firing = slot(0.3)
    const next = slot()
    const timeline = sweepCardScore({ slots: [firing, next], from: FROM }, label(), hooks())

    timeline.time(CARD_SCORE_FADE + SWEEP_STEP + 0.05)

    expect(next.card.style.transform).toBe('')
    expect(timeline.duration()).toBeGreaterThan(CARD_SCORE_FADE + 2 * SWEEP_STEP)
  })

  test('an empty loadout only waits out the fade', () => {
    const timeline = sweepCardScore({ slots: [], from: FROM }, label(), hooks())

    expect(timeline.duration()).toBeCloseTo(CARD_SCORE_FADE)
  })
})

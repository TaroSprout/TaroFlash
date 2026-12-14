import { describe, test, expect, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import {
  BANK_COUNTED,
  bankFiredScore,
  CARD_SCORE_FADE,
  cardScoreSlots,
  cardScoreEnter,
  cardScoreLeave,
  FIRED_BANK_LEAD,
  SWEEP_STEP,
  sweepCardScore
} from '@/utils/animations/card-score'
import { BUMP_RISE } from '@/utils/animations/count-bump'

const BASE = { points: 0, fortune: 0 }

function slot(total = null) {
  return {
    card: document.createElement('div'),
    floater: document.createElement('span'),
    total
  }
}

function fortuneSlot(fortune, points = 0) {
  return slot({ points, fortune })
}

function pointsSlot(points) {
  return slot({ points, fortune: 0 })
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
    const firing = fortuneSlot(0.1)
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
    const slots = [fortuneSlot(0.1), slot(), fortuneSlot(0.3)]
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
    const firing = fortuneSlot(0.1, 5)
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
    const timeline = sweepCardScore({ slots: [fortuneSlot(0.4)], base }, label(), counted)

    timeline.progress(1)

    expect(counted.onFortune.mock.calls).toEqual([[0.4]])
  })

  test('a firing slot drifts its floater and counts its Fortune onto the label', () => {
    const firing = fortuneSlot(0.2)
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
    const firing = fortuneSlot(0.2)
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
    const slots = [fortuneSlot(0.1), slot(), fortuneSlot(0.3)]
    const timeline = sweepCardScore({ slots, base: BASE }, label(), counted)

    timeline.progress(1)

    expect(counted.onFortune.mock.calls).toEqual([[0.1], [0.2], [0.3]])
  })

  test('holds the next slot until the firing count is done', () => {
    const firing = fortuneSlot(0.3)
    const next = fortuneSlot(0.4)
    const timeline = sweepCardScore({ slots: [firing, next], base: BASE }, label(), hooks())

    timeline.time(CARD_SCORE_FADE + SWEEP_STEP + 0.05)

    expect(next.card.style.transform).toBe('')
    expect(timeline.duration()).toBeGreaterThan(CARD_SCORE_FADE + 2 * SWEEP_STEP)
  })

  test('pops a points firing and counts its points on from the base', () => {
    const counted = hooks()
    const long_shot = pointsSlot(5)
    const base = { points: 2, fortune: 0 }
    const timeline = sweepCardScore({ slots: [long_shot], base }, label(), counted)

    timeline.time(CARD_SCORE_FADE + 2 * 0.06 + BUMP_RISE + 0.01)

    expect(long_shot.card.style.transform).not.toBe('')
    expect(Number(long_shot.floater.style.opacity)).toBeGreaterThan(0)

    timeline.progress(1)

    expect(counted.onPoints.mock.calls).toEqual([[1], [2], [3], [4], [5]])
    expect(counted.onFortune).not.toHaveBeenCalled()
    expect(counted.onFire.mock.calls).toEqual([[0]])
  })

  test('an empty loadout only waits out the fade', () => {
    const timeline = sweepCardScore({ slots: [], base: BASE }, label(), hooks())

    expect(timeline.duration()).toBeCloseTo(CARD_SCORE_FADE)
  })
})

describe('bankFiredScore', () => {
  const FROM = { points: 10, fortune: 1 }
  const TO = { points: 13, fortune: 1 }

  test('starts the bank count as the last slot pop peaks', () => {
    const counted = hooks()
    const consolation = pointsSlot(3)
    const timeline = bankFiredScore({ slots: [consolation], from: FROM, to: TO }, label(), counted)

    timeline.time(FIRED_BANK_LEAD + BUMP_RISE + 0.1)

    expect(counted.onPoints).toHaveBeenCalled()
  })

  test('pops each firing slot as the bank counts', () => {
    const counted = hooks()
    const consolation = pointsSlot(3)
    const timeline = bankFiredScore(
      { slots: [slot(), consolation], from: FROM, to: TO },
      label(),
      counted
    )

    timeline.time(FIRED_BANK_LEAD + BUMP_RISE + 0.01)

    expect(consolation.card.style.transform).not.toBe('')
    expect(Number(consolation.floater.style.opacity)).toBeGreaterThan(0)
    expect(counted.onFire.mock.calls).toEqual([[0]])

    timeline.progress(1)

    expect(counted.onPoints.mock.calls.at(-1)).toEqual([13])
  })

  test('marks the end of the count before the floater finishes drifting', () => {
    const counted = hooks()
    const consolation = pointsSlot(3)
    const timeline = bankFiredScore({ slots: [consolation], from: FROM, to: TO }, label(), counted)
    const at = timeline.labels[BANK_COUNTED]

    timeline.time(at)

    expect(counted.onPoints.mock.calls.at(-1)).toEqual([13])
    expect(at).toBeLessThan(timeline.duration())
  })

  test('holds a pause before the first firing slot pops', () => {
    const counted = hooks()
    const consolation = pointsSlot(3)
    const timeline = bankFiredScore({ slots: [consolation], from: FROM, to: TO }, label(), counted)

    timeline.time(FIRED_BANK_LEAD - 0.05)

    expect(consolation.card.style.transform).toBe('')
    expect(counted.onFire).not.toHaveBeenCalled()
  })

  test('leaves a quiet slot still', () => {
    const quiet = slot()
    const timeline = bankFiredScore({ slots: [quiet], from: FROM, to: TO }, label(), hooks())

    timeline.time(0.05)

    expect(quiet.card.style.transform).toBe('')
  })

  test('with no firing slot, counts at once', () => {
    const counted = hooks()
    const timeline = bankFiredScore({ slots: [], from: FROM, to: TO }, label(), counted)

    timeline.time(0.2)

    expect(counted.onPoints).toHaveBeenCalled()
    expect(counted.onFire).not.toHaveBeenCalled()
  })
})

describe('cardScoreSlots', () => {
  test("pairs each loadout key with its slot's card and floater and its step's total", () => {
    const cards = [document.createElement('div'), document.createElement('div')]
    const floaters = [document.createElement('span'), document.createElement('span')]
    const firing = { key: 'long_shot', fortune: 0, points: 2.5 }
    const steps = [{ firing, total: { points: 12.5, fortune: 0 } }]

    const slots = cardScoreSlots(['steady_hand', 'long_shot'], { cards, floaters }, steps)

    expect(slots).toEqual([
      { card: cards[0], floater: floaters[0], total: null },
      { card: cards[1], floater: floaters[1], total: { points: 12.5, fortune: 0 } }
    ])
  })

  test('skips a slot with no card rendered', () => {
    const slots = cardScoreSlots(['steady_hand'], { cards: [], floaters: [] }, [])

    expect(slots).toEqual([])
  })
})

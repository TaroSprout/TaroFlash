import { describe, test, expect, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import {
  AWARD_FLY_DURATION,
  CARD_FLING_DURATION,
  CARD_HOLD_DURATION,
  CARD_SNAP_BACK_DURATION,
  flingCardAway,
  holdThenFlingUp,
  snapCardBack
} from '@/utils/animations/card-fling'

function el() {
  return document.createElement('div')
}

function fling(options = {}) {
  return holdThenFlingUp(el(), { reduced: false, onExitStart: vi.fn(), ...options })
}

function tweensOf(timeline) {
  return timeline.getChildren().filter((child) => child instanceof gsap.core.Tween)
}

function flingTweenOf(timeline) {
  return tweensOf(timeline).find((tween) => 'yPercent' in tween.vars)
}

afterEach(() => {
  gsap.globalTimeline.timeScale(1)
  gsap.globalTimeline.clear()
})

describe('holdThenFlingUp — full motion', () => {
  test('holds for the award beat, then flies out over the award fly length', () => {
    const timeline = fling()
    const [hold] = tweensOf(timeline)
    const fly = flingTweenOf(timeline)

    expect(hold.duration()).toBeCloseTo(CARD_HOLD_DURATION)
    expect(fly.duration()).toBeCloseTo(AWARD_FLY_DURATION)
    expect(fly.startTime()).toBeCloseTo(CARD_HOLD_DURATION)
  })

  test('flings upward by its own height plus the viewport, clearing the screen', () => {
    const fly = flingTweenOf(fling())

    expect(fly.vars.yPercent).toBe(-100)
    expect(fly.vars.y).toBe('-100vh')
  })

  test('flies out slower than a study card flings', () => {
    expect(AWARD_FLY_DURATION).toBeGreaterThan(CARD_FLING_DURATION)
  })

  test('holds on real seconds, untouched by the tier time scale', () => {
    gsap.globalTimeline.timeScale(2)
    const [hold] = tweensOf(fling())

    expect(hold.duration()).toBeCloseTo(CARD_HOLD_DURATION * 2)
  })

  test('reports the exit start after the hold, with the fling length in real seconds', () => {
    gsap.globalTimeline.timeScale(2)
    const onExitStart = vi.fn()
    const timeline = fling({ onExitStart })
    const mid_hold = CARD_HOLD_DURATION / timeline.duration()

    timeline.progress(mid_hold)
    expect(onExitStart).not.toHaveBeenCalled()

    timeline.progress(1)
    expect(onExitStart).toHaveBeenCalledWith(AWARD_FLY_DURATION / 2)
  })
})

describe('holdThenFlingUp — reduced motion', () => {
  test('holds, then reports a zero-length exit with no fling', () => {
    const onExitStart = vi.fn()
    const timeline = fling({ reduced: true, onExitStart })

    timeline.progress(1)

    expect(onExitStart).toHaveBeenCalledWith(0)
    expect(flingTweenOf(timeline)).toBeUndefined()
    expect(timeline.duration()).toBeCloseTo(CARD_HOLD_DURATION)
  })
})

describe('flingCardAway', () => {
  test('flies the card the given distance in its direction, tilted the same way', () => {
    const card = el()

    flingCardAway(card, -1, 900, vi.fn())

    expect(card.style.transition).toBe(`transform ${CARD_FLING_DURATION}s ease-out`)
    expect(card.style.transform).toBe('translateX(-900px) rotate(-45deg)')
  })

  test('lands once its transition ends', () => {
    const card = el()
    const onLanded = vi.fn()

    flingCardAway(card, 1, 900, onLanded)
    expect(onLanded).not.toHaveBeenCalled()

    card.dispatchEvent(new Event('transitionend'))

    expect(onLanded).toHaveBeenCalledOnce()
  })

  test('lands once, however its transition finishes', () => {
    const card = el()
    const onLanded = vi.fn()

    flingCardAway(card, 1, 900, onLanded)
    card.dispatchEvent(new Event('transitioncancel'))
    card.dispatchEvent(new Event('transitionend'))

    expect(onLanded).toHaveBeenCalledOnce()
  })

  test('a cancelled snap-back does not land the fling that replaced it', () => {
    const card = el()
    const onLanded = vi.fn()
    card.getAnimations = () => [{ playState: 'running' }]

    flingCardAway(card, 1, 900, onLanded)
    card.dispatchEvent(new Event('transitioncancel'))

    expect(onLanded).not.toHaveBeenCalled()

    card.getAnimations = () => []
    card.dispatchEvent(new Event('transitionend'))

    expect(onLanded).toHaveBeenCalledOnce()
  })
})

describe('flingCardAway — a transition inside the card', () => {
  test.each(['transitionend', 'transitioncancel'])('a child %s does not land the card', (type) => {
    const card = el()
    const label = el()
    card.append(label)
    const onLanded = vi.fn()

    flingCardAway(card, 1, 900, onLanded)
    label.dispatchEvent(new Event(type, { bubbles: true }))

    expect(onLanded).not.toHaveBeenCalled()

    card.dispatchEvent(new Event('transitionend'))

    expect(onLanded).toHaveBeenCalledOnce()
  })
})

describe('snapCardBack', () => {
  test('returns the card to rest over the snap-back length', () => {
    const card = el()
    card.style.transform = 'translateX(40px)'

    snapCardBack(card, vi.fn())

    expect(card.style.transition).toBe(`transform ${CARD_SNAP_BACK_DURATION}s ease-out`)
    expect(card.style.transform).toBe('')
  })

  test('reports rest once, when its transition ends', () => {
    const card = el()
    const onRested = vi.fn()

    snapCardBack(card, onRested)
    card.dispatchEvent(new Event('transitionend'))
    card.dispatchEvent(new Event('transitionend'))

    expect(onRested).toHaveBeenCalledOnce()
  })
})

import { describe, test, expect, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import {
  AWARD_FLY_DURATION,
  CARD_FLING_DURATION,
  CARD_HOLD_DURATION,
  holdThenFlingUp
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

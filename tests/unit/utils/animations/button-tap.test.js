import { describe, test, expect, afterEach } from 'vite-plus/test'
import { gsap } from 'gsap'
import {
  BUTTON_TAP_DURATION,
  BUTTON_TAP_PEAK,
  playButtonTap,
  playButtonSweep
} from '@/utils/animations/button-tap'

function el() {
  return document.createElement('div')
}

function tweensOf(timeline) {
  return timeline.getChildren(false, true, false).filter((tween) => tween.duration() > 0)
}

afterEach(() => {
  gsap.globalTimeline.timeScale(1)
  gsap.globalTimeline.clear()
})

describe('playButtonTap — non-yoyo (default)', () => {
  test('tweens scale and rotate with expo.out easing over BUTTON_TAP_DURATION', () => {
    const [pop] = tweensOf(playButtonTap(el()))

    expect(pop.vars).toMatchObject({
      scale: 1.2,
      rotate: 3,
      duration: BUTTON_TAP_DURATION,
      ease: 'expo.out'
    })
  })

  test('forwards a custom duration', () => {
    const [pop] = tweensOf(playButtonTap(el(), { duration: 0.5 }))

    expect(pop.vars.duration).toBe(0.5)
  })

  test('places the peak label at the high point, the end of the pop', () => {
    const timeline = playButtonTap(el())

    expect(timeline.labels[BUTTON_TAP_PEAK]).toBeCloseTo(BUTTON_TAP_DURATION)
  })

  test('hands the resting transform back to the stylesheet when it lands', () => {
    const target = el()
    const timeline = playButtonTap(target)

    timeline.progress(1)

    expect(target.style.transform).toBe('')
  })
})

describe('playButtonTap — yoyo', () => {
  test('builds an up tween, a peak label at step+hold, then a return tween', () => {
    const timeline = playButtonTap(el(), { yoyo: true, duration: 0.4, hold: 0.5 })
    const [up, down] = tweensOf(timeline)

    expect(up.vars).toMatchObject({ scale: 1.3, rotate: 3, duration: 0.2 })
    expect(down.vars).toMatchObject({ scale: 1, rotate: 0, duration: 0.2 })
    expect(timeline.labels[BUTTON_TAP_PEAK]).toBeCloseTo(0.7)
  })

  test('holds at the peak for real seconds whatever the tier time scale', () => {
    gsap.globalTimeline.timeScale(2)

    const timeline = playButtonTap(el(), { yoyo: true, duration: 0.4, hold: 0.5 })
    const [, down] = tweensOf(timeline)

    expect(timeline.labels[BUTTON_TAP_PEAK]).toBeCloseTo(1.2)
    expect(down.startTime()).toBeCloseTo(1.2)
  })
})

describe('playButtonSweep', () => {
  test('runs a plain hold tween for the given duration with no visual change', () => {
    const target = el()
    const sweep = playButtonSweep(target, 0.3)

    expect(sweep.duration()).toBe(0.3)
    expect(target.style.transform).toBe('')
  })

  test('defaults duration to BUTTON_TAP_DURATION', () => {
    expect(playButtonSweep(el()).duration()).toBe(BUTTON_TAP_DURATION)
  })

  test('holds for real seconds whatever the tier time scale', () => {
    gsap.globalTimeline.timeScale(2)

    expect(playButtonSweep(el()).timeScale()).toBe(0.5)
  })
})

test('BUTTON_TAP_DURATION is a positive number', () => {
  expect(BUTTON_TAP_DURATION).toBeGreaterThan(0)
})

import { describe, test, expect, afterEach } from 'vite-plus/test'
import { gsap } from 'gsap'
import { pathLayer, tweenOf } from '@tests/helpers/deal-stage'
import {
  FLY_AWAY_DURATION,
  roundPathEnter,
  roundPathFall,
  roundPathLeave
} from '@/utils/animations/round-path-deal'

afterEach(() => {
  gsap.globalTimeline.clear()
  document.body.innerHTML = ''
})

const CLEARANCE = { up: 300, down: 260, left: 120, right: 140 }

function reach() {
  return CLEARANCE
}

describe('roundPathLeave', () => {
  test('flies the centred card up, speeding away', () => {
    const { layer, stops } = pathLayer()

    roundPathLeave(layer, { reach })

    expect(tweenOf(stops[2]).vars).toMatchObject({ duration: FLY_AWAY_DURATION, ease: 'in' })
  })

  test('flies the centred card only just past the top of the path', () => {
    const { layer, stops } = pathLayer()

    roundPathLeave(layer, { reach }).progress(1)

    const y = gsap.getProperty(stops[2], 'y')
    expect(y).toBeLessThan(-CLEARANCE.up)
    expect(y).toBeGreaterThan(-CLEARANCE.up * 1.2)
  })

  test('flies the cards before the centred one just past the left edge, those after past the right', () => {
    const { layer, stops } = pathLayer()

    const leave = roundPathLeave(layer, { reach })
    expect(tweenOf(stops[0]).targets()).toEqual([stops[0], stops[1]])
    leave.progress(1)

    expect(gsap.getProperty(stops[0], 'x')).toBeLessThan(-CLEARANCE.left)
    expect(gsap.getProperty(stops[0], 'x')).toBeGreaterThan(-CLEARANCE.left * 1.3)
    expect(gsap.getProperty(stops[3], 'x')).toBeGreaterThan(CLEARANCE.right)
    expect(gsap.getProperty(stops[3], 'x')).toBeLessThan(CLEARANCE.right * 1.3)
  })

  test('measures the travel from where a card already is', () => {
    const { layer, stops } = pathLayer()
    gsap.set(stops[2], { y: -50 })

    roundPathLeave(layer, { reach }).progress(1)

    expect(gsap.getProperty(stops[2], 'y')).toBeLessThan(-50 - CLEARANCE.up)
  })

  test('pushes a card already scrolled out past the left edge further out, never back in', () => {
    const { layer, stops } = pathLayer()
    const scrolled_out = () => ({ ...CLEARANCE, left: -900 })

    roundPathLeave(layer, { reach: scrolled_out }).progress(1)

    expect(gsap.getProperty(stops[0], 'x')).toBeLessThan(0)
  })

  test('fades the line layer out', () => {
    const { layer, line } = pathLayer()

    roundPathLeave(layer, { reach })

    expect(tweenOf(line).vars).toMatchObject({ opacity: 0 })
  })

  test('plays instantly when asked', () => {
    const { layer, stops } = pathLayer()

    roundPathLeave(layer, { instant: true, reach })

    expect(tweenOf(stops[2]).vars.duration).toBe(0)
  })
})

describe('roundPathEnter', () => {
  test('mirrors the leave: same duration, easing in to rest', () => {
    const { layer, stops } = pathLayer()

    roundPathEnter(layer)

    expect(tweenOf(stops[2]).vars).toMatchObject({ duration: FLY_AWAY_DURATION, ease: 'out' })
  })

  test('stretches the slide in by the factor the caller asks for', () => {
    const { layer, stops } = pathLayer()

    roundPathEnter(layer, { stretch: 1.5 })

    expect(tweenOf(stops[2]).vars.duration).toBeCloseTo(FLY_AWAY_DURATION * 1.5)
  })

  test('fires its start cue once the hold is over', () => {
    const { layer } = pathLayer()
    let started = 0

    const back = roundPathEnter(layer, { delay: 0.2, onStart: () => started++ })
    expect(started).toBe(0)

    back.progress(1)
    expect(started).toBe(1)
  })

  test('returns every card to rest from where it is, not from a fixed start', () => {
    const { layer, stops } = pathLayer()

    roundPathEnter(layer)

    const tween = tweenOf(stops[2])
    expect(tween.vars.startAt).toBeUndefined()
    expect(tween.vars).toMatchObject({ x: 0, xPercent: 0, y: 0, yPercent: 0 })
    expect(tween.targets()).toEqual(stops)
  })

  test('holds every card where it is for the given delay', () => {
    const { layer } = pathLayer()

    expect(roundPathEnter(layer, { delay: 0.3 }).delay()).toBe(0.3)
    expect(roundPathEnter(layer, { delay: 0.3, instant: true }).delay()).toBe(0)
  })

  test('starts each card just outside the path when given a reach, then flies it to rest', () => {
    const { layer, stops } = pathLayer()

    roundPathEnter(layer, { outside: reach })

    expect(gsap.getProperty(stops[0], 'x')).toBeLessThan(0)
    expect(gsap.getProperty(stops[2], 'y')).toBeLessThan(0)
    expect(gsap.getProperty(stops[3], 'x')).toBeGreaterThan(0)
    expect(tweenOf(stops[2]).vars).toMatchObject({ x: 0, y: 0 })
  })

  test('fades the line layer back in', () => {
    const { layer, line } = pathLayer()

    roundPathEnter(layer)

    expect(tweenOf(line).vars.startAt).toBeUndefined()
    expect(tweenOf(line).vars).toMatchObject({ opacity: 1 })
  })
})

describe('roundPathFall', () => {
  test('drops every card just past the bottom of the path', () => {
    const { layer, stops } = pathLayer()

    roundPathFall(layer, { reach }).progress(1)

    for (const stop of stops) {
      const y = gsap.getProperty(stop, 'y')
      expect(y).toBeGreaterThan(CLEARANCE.down)
      expect(y).toBeLessThan(CLEARANCE.down * 1.3)
    }
  })

  test('leaves the cards where they sit sideways', () => {
    const { layer, stops } = pathLayer()

    roundPathFall(layer, { reach }).progress(1)

    expect(gsap.getProperty(stops[0], 'x')).toBe(0)
  })

  test('fades the line layer out', () => {
    const { layer, line } = pathLayer()

    roundPathFall(layer, { reach })

    expect(tweenOf(line).vars).toMatchObject({ opacity: 0 })
  })

  test('drops each card over 0.48s, 0.045s after the one before', () => {
    const { layer, stops } = pathLayer()

    const fall = roundPathFall(layer, { reach })

    expect(tweenOf(stops[0]).vars).toMatchObject({ duration: 0.48, stagger: 0.045 })
    expect(fall.duration()).toBeCloseTo(0.48 + 0.045 * (stops.length - 1))
  })

  test('plays instantly when asked', () => {
    const { layer, stops } = pathLayer()

    roundPathFall(layer, { instant: true, reach })

    expect(tweenOf(stops[0]).vars.duration).toBe(0)
  })
})

import { describe, test, expect, afterEach } from 'vite-plus/test'
import { gsap } from 'gsap'
import { pathLayer, tweenOf } from '@tests/helpers/deal-stage'
import {
  FLY_AWAY_DURATION,
  roundPathEnter,
  roundPathLeave
} from '@/utils/animations/round-path-deal'

afterEach(() => {
  gsap.globalTimeline.clear()
  document.body.innerHTML = ''
})

describe('roundPathLeave', () => {
  test('flies the centred card up and out on the tuned award fly-away', () => {
    const { layer, stops } = pathLayer()

    roundPathLeave(layer)

    expect(tweenOf(stops[2]).vars).toMatchObject({
      yPercent: -100,
      y: '-100vh',
      duration: FLY_AWAY_DURATION,
      ease: 'out'
    })
  })

  test('flies the cards before the centred one left and those after it right', () => {
    const { layer, stops } = pathLayer()

    roundPathLeave(layer)

    expect(gsap.getTweensOf(stops[0])[0].targets()).toEqual([stops[0], stops[1]])
    expect(tweenOf(stops[0]).vars).toMatchObject({ xPercent: -100, x: '-100vw' })
    expect(tweenOf(stops[3]).vars).toMatchObject({ xPercent: 100, x: '100vw' })
  })

  test('fades the line layer out', () => {
    const { layer, line } = pathLayer()

    roundPathLeave(layer)

    expect(tweenOf(line).vars).toMatchObject({ opacity: 0 })
  })

  test('plays instantly when asked', () => {
    const { layer, stops } = pathLayer()

    roundPathLeave(layer, { instant: true })

    expect(tweenOf(stops[2]).vars.duration).toBe(0)
  })
})

describe('roundPathEnter', () => {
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

  test('fades the line layer back in', () => {
    const { layer, line } = pathLayer()

    roundPathEnter(layer)

    expect(tweenOf(line).vars.startAt).toBeUndefined()
    expect(tweenOf(line).vars).toMatchObject({ opacity: 1 })
  })
})

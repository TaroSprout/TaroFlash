import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { gsap } from 'gsap'
import { flushPromises } from '@vue/test-utils'
import { hand, marked, pathLayer, ticker, tweenOf } from '@tests/helpers/deal-stage'
import { RETURN_OVERLAP, handDealOut, handDealSwaps } from '@/utils/animations/hand-deal'
import { FLY_AWAY_DURATION } from '@/utils/animations/round-path-deal'

beforeEach(() => {
  gsap.ticker.tick()
})

afterEach(() => {
  gsap.globalTimeline.clear()
  document.body.innerHTML = ''
})

describe('handDealOut', () => {
  test('drops the tiles and lifts the pouch cards together', () => {
    const { el, tiles } = hand()
    const [pouch_card] = marked(el, 'data-pouch-card', 1)

    const leave = handDealOut(el, { instant: false })

    expect(tweenOf(tiles[0]).vars).toMatchObject({ opacity: 0 })
    expect(tweenOf(pouch_card).vars).toMatchObject({ opacity: 0 })
    expect(leave.getChildren(true, true, false)).toContain(tweenOf(pouch_card))
  })

  test('lands at once under reduced motion', () => {
    const { el, tiles } = hand()

    handDealOut(el, { instant: true })

    expect(tiles[0].style.opacity).toBe('0')
  })
})

describe('handDealSwaps', () => {
  function stage(count = 3) {
    return { path: pathLayer(), hand: hand(count) }
  }

  function cues(overrides = {}) {
    return {
      tick: vi.fn(),
      returning: vi.fn(),
      seen: () => true,
      reach: () => ({ up: 300, left: 120, right: 140 }),
      ...overrides
    }
  }

  function returnOf(stops) {
    return tweenOf(stops[2]).parent
  }

  test('the first entry flies the round cards in from outside the path', () => {
    const { path } = stage()
    const swaps = handDealSwaps(() => false, cues())

    swaps.path.onEnter(path.layer, vi.fn())

    expect(gsap.getProperty(path.stops[0], 'x')).toBeLessThan(0)
    expect(returnOf(path.stops).delay()).toBe(0)
  })

  test('holds the round cards back by the arrival the caller asks for', () => {
    const { path } = stage()
    const swaps = handDealSwaps(
      () => false,
      cues({ arrival: () => ({ delay: 0.1, stretch: 1.5 }) })
    )

    swaps.path.onEnter(path.layer, vi.fn())

    expect(returnOf(path.stops).delay()).toBeCloseTo(0.1)
    expect(tweenOf(path.stops[0]).vars.duration).toBeCloseTo(FLY_AWAY_DURATION * 1.5)
  })

  test('Back brings the round cards in only once the grid is nearly gone', () => {
    const { path, hand } = stage()
    const swaps = handDealSwaps(() => false, cues())

    swaps.hand.onLeave(hand.el, vi.fn())
    const leave = tweenOf(hand.tiles[0]).parent
    swaps.path.onEnter(path.layer, vi.fn())

    expect(returnOf(path.stops).delay()).toBeCloseTo(leave.duration() - RETURN_OVERLAP)
    expect(leave.duration()).toBeGreaterThan(RETURN_OVERLAP)
  })

  test('Back mid-drop waits only for what is left of the grid', () => {
    const { path, hand } = stage()
    const swaps = handDealSwaps(() => false, cues())

    swaps.hand.onLeave(hand.el, vi.fn())
    const leave = tweenOf(hand.tiles[0]).parent
    leave.time(leave.duration())
    swaps.path.onEnter(path.layer, vi.fn())

    expect(returnOf(path.stops).delay()).toBe(0)
  })

  test('Back returns the round cards at once under reduced motion', () => {
    const { path, hand } = stage()
    const swaps = handDealSwaps(() => true, cues())

    swaps.hand.onLeave(hand.el, vi.fn())
    swaps.path.onEnter(path.layer, vi.fn())

    expect(returnOf(path.stops).delay()).toBe(0)
  })

  test('a Back mid-Deal hands the cards back from where they are', () => {
    const { path } = stage()
    const swaps = handDealSwaps(() => false, cues())

    swaps.path.onLeave(path.layer, vi.fn())
    tweenOf(path.stops[2]).progress(0.5)
    swaps.path.onEnter(path.layer, vi.fn())

    const tweens = gsap.getTweensOf(path.stops[2])
    expect(tweens).toHaveLength(1)
    expect(tweens[0].vars).toMatchObject({ y: 0, yPercent: 0 })
  })

  test('a Deal mid-Back flies the cards out from where they are', () => {
    const { path } = stage()
    const swaps = handDealSwaps(() => false, cues())

    swaps.path.onEnter(path.layer, vi.fn())
    swaps.path.onLeave(path.layer, vi.fn())

    const tweens = gsap.getTweensOf(path.stops[2])
    expect(tweens).toHaveLength(1)
    expect(tweens[0].vars).toMatchObject({ ease: 'in' })
  })

  test('a Back mid-rise drops the tiles from where they are', () => {
    const { hand } = stage()
    const swaps = handDealSwaps(() => false, cues())

    swaps.hand.onEnter(hand.el, vi.fn())
    swaps.hand.onLeave(hand.el, vi.fn())

    expect(gsap.getTweensOf(hand.tiles[0])).toHaveLength(1)
    expect(tweenOf(hand.tiles[0]).vars).toMatchObject({ opacity: 0 })
    expect(hand.tiles[0].style.opacity).toBe('0')
  })

  test('Deal ticks only once under reduced motion', () => {
    const { hand } = stage(5)
    const { tick, ticks } = ticker()

    handDealSwaps(() => true, cues({ tick })).hand.onEnter(hand.el, vi.fn())

    expect(ticks()).toBe(1)
  })

  test('Back sounds the return once, as the round cards start back', () => {
    const { path, hand } = stage()
    const returning = vi.fn()
    const swaps = handDealSwaps(() => false, cues({ returning }))

    swaps.hand.onLeave(hand.el, vi.fn())
    swaps.path.onEnter(path.layer, vi.fn())
    const back = returnOf(path.stops)
    expect(back.delay()).toBeGreaterThan(0)
    expect(returning).not.toHaveBeenCalled()

    back.totalTime(0.001)
    expect(returning).toHaveBeenCalledOnce()

    back.progress(1)
    expect(returning).toHaveBeenCalledOnce()
  })

  test('Back sounds the return once under reduced motion', () => {
    const { path, hand } = stage()
    const returning = vi.fn()
    const swaps = handDealSwaps(() => true, cues({ returning }))

    swaps.hand.onLeave(hand.el, vi.fn())
    swaps.path.onEnter(path.layer, vi.fn())
    returnOf(path.stops).progress(1)

    expect(returning).toHaveBeenCalledOnce()
  })

  test('a Deal before the round cards start back stays silent', () => {
    const { path, hand } = stage()
    const returning = vi.fn()
    const swaps = handDealSwaps(() => false, cues({ returning }))

    swaps.hand.onLeave(hand.el, vi.fn())
    swaps.path.onEnter(path.layer, vi.fn())
    swaps.path.onLeave(path.layer, vi.fn())
    gsap.ticker.tick()

    expect(returning).not.toHaveBeenCalled()
  })

  test('deals and drops only the tiles the stage sees', () => {
    const { hand } = stage(4)
    const seen = (_root, tile) => tile !== hand.tiles[3]
    const swaps = handDealSwaps(() => false, cues({ seen }))

    swaps.hand.onEnter(hand.el, vi.fn())
    expect(tweenOf(hand.tiles[0]).targets()).toEqual(hand.tiles.slice(0, 3))

    swaps.hand.onLeave(hand.el, vi.fn())
    expect(tweenOf(hand.tiles[0]).targets()).toEqual(hand.tiles.slice(0, 3))
  })

  test('reads reduced motion at play time', () => {
    const { path } = stage()

    handDealSwaps(() => true, cues()).path.onLeave(path.layer, vi.fn())

    expect(tweenOf(path.stops[2]).vars.duration).toBe(0)
  })

  test('calls done once the rise completes', async () => {
    const { hand } = stage()
    const done = vi.fn()

    handDealSwaps(() => false, cues()).hand.onEnter(hand.el, done)
    await flushPromises()
    expect(done).not.toHaveBeenCalled()

    tweenOf(hand.tiles[0]).parent.progress(1)
    await flushPromises()

    expect(done).toHaveBeenCalledOnce()
  })
})

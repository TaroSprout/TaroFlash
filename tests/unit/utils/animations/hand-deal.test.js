import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { gsap } from 'gsap'
import { flushPromises } from '@vue/test-utils'
import {
  FLY_AWAY_DURATION,
  RETURN_OVERLAP,
  TILE_LEAVE_STAGGER,
  TILE_LEAVE_STAGGER_SPREAD,
  TILE_RISE_DELAY,
  TILE_STAGGER,
  TILE_STAGGER_SPREAD,
  handDealSwaps,
  handTilesEnter,
  handTilesLeave,
  roundPathEnter,
  roundPathLeave
} from '@/utils/animations/hand-deal'

afterEach(() => {
  gsap.globalTimeline.clear()
  document.body.innerHTML = ''
})

function pathLayer({ centred = 2, count = 4 } = {}) {
  const layer = document.createElement('div')
  const stops = Array.from({ length: count }, (_, index) => {
    const stop = document.createElement('button')
    stop.setAttribute('data-deal-stop', '')
    if (index === centred) stop.setAttribute('data-centred', 'true')
    layer.append(stop)
    return stop
  })
  const line = document.createElement('div')
  line.setAttribute('data-deal-line', '')
  layer.append(line)
  document.body.append(layer)

  return { layer, stops, line }
}

function hand(count = 3) {
  const el = document.createElement('div')
  const tiles = Array.from({ length: count }, () => {
    const tile = document.createElement('div')
    tile.setAttribute('data-deal-tile', '')
    el.append(tile)
    return tile
  })
  document.body.append(el)

  return { el, tiles }
}

function tweenOf(el) {
  return gsap.getTweensOf(el)[0]
}

function tilesTweenOf(timeline) {
  return timeline.getChildren(false, true, false)[0]
}

function ticker() {
  const tick = vi.fn()
  const ticks = () => tick.mock.calls.length

  return { tick, ticks }
}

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

describe('handTilesEnter', () => {
  test('raises the tiles from below in a quick stagger', () => {
    const { el, tiles } = hand()

    handTilesEnter(el)

    const tween = tweenOf(tiles[0])
    expect(tween.targets()).toEqual(tiles)
    expect(tween.vars.startAt).toMatchObject({ opacity: 0 })
    expect(tween.vars.startAt.y).toBeGreaterThan(0)
    expect(tween.vars).toMatchObject({ y: 0, opacity: 1, ease: 'spring', stagger: TILE_STAGGER })
  })

  test('waits for the round cards to clear before rising', () => {
    const { el, tiles } = hand()

    handTilesEnter(el)

    expect(tweenOf(tiles[0]).vars.delay).toBe(TILE_RISE_DELAY)
    expect(TILE_RISE_DELAY).toBeLessThan(FLY_AWAY_DURATION)
  })

  test('tightens the stagger so a full hand still lands quickly', () => {
    const { el } = hand(20)

    const tween = tilesTweenOf(handTilesEnter(el))

    expect(tween.vars.stagger).toBeCloseTo(TILE_STAGGER_SPREAD / 19)
  })

  test('drops the stagger when instant', () => {
    const { el, tiles } = hand()

    const tween = tilesTweenOf(handTilesEnter(el, { instant: true }))

    expect(tween.vars).toMatchObject({ duration: 0, delay: 0, stagger: 0 })
    expect(tiles[0].style.opacity).toBe('')
  })

  test('ticks as each tile starts to rise', () => {
    const { el } = hand()
    const { tick, ticks } = ticker()
    const rise = handTilesEnter(el, { tick })

    rise.time(TILE_RISE_DELAY - 0.001)
    expect(ticks()).toBe(0)

    rise.time(TILE_RISE_DELAY + 0.001)
    expect(ticks()).toBe(1)

    rise.time(TILE_RISE_DELAY + TILE_STAGGER + 0.001)
    expect(ticks()).toBe(2)

    rise.progress(1)
    expect(ticks()).toBe(3)
  })

  test('ticks once, not once per tile, when instant', () => {
    const { el } = hand(5)
    const { tick, ticks } = ticker()

    handTilesEnter(el, { instant: true, tick })

    expect(ticks()).toBe(1)
  })

  test('stays silent with no tiles to raise', () => {
    const { el } = hand(0)
    const { tick, ticks } = ticker()

    handTilesEnter(el, { instant: true, tick }).progress(1)

    expect(ticks()).toBe(0)
  })
})

describe('handTilesLeave', () => {
  test('drops the tiles away bottom tile first, starting fast', () => {
    const { el, tiles } = hand()

    handTilesLeave(el)

    const tween = tweenOf(tiles[0])
    expect(tween.targets()).toEqual(tiles)
    expect(tween.vars).toMatchObject({
      opacity: 0,
      ease: 'out',
      stagger: { each: TILE_LEAVE_STAGGER, from: 'end' }
    })
  })

  test('leaves the last tile first and the first tile last', () => {
    const { el, tiles } = hand()

    handTilesLeave(el).time(TILE_LEAVE_STAGGER * 1.5)

    const [first, middle, last] = tiles.map((tile) => gsap.getProperty(tile, 'opacity'))
    expect(last).toBeLessThan(middle)
    expect(middle).toBeLessThan(first)
    expect(first).toBe(1)
  })

  test('staggers the drop tighter than the rise', () => {
    expect(TILE_LEAVE_STAGGER).toBeLessThan(TILE_STAGGER)
    expect(TILE_LEAVE_STAGGER_SPREAD).toBeLessThan(TILE_STAGGER_SPREAD)
  })

  test('caps the stagger so a full hand still drops quickly', () => {
    const { el } = hand(20)

    expect(tilesTweenOf(handTilesLeave(el)).vars.stagger.each).toBeCloseTo(
      TILE_LEAVE_STAGGER_SPREAD / 19
    )
  })

  test('drops the stagger when instant', () => {
    const { el } = hand()

    expect(tilesTweenOf(handTilesLeave(el, { instant: true })).vars.stagger.each).toBe(0)
  })

  test('ticks as each tile starts to drop', () => {
    const { el } = hand()
    const { tick, ticks } = ticker()
    const drop = handTilesLeave(el, { tick })

    drop.time(0.001)
    expect(ticks()).toBe(1)

    drop.time(TILE_LEAVE_STAGGER + 0.001)
    expect(ticks()).toBe(2)

    drop.progress(1)
    expect(ticks()).toBe(3)
  })

  test('ticks once, not once per tile, when instant', () => {
    const { el } = hand(5)
    const { tick, ticks } = ticker()

    handTilesLeave(el, { instant: true, tick })

    expect(ticks()).toBe(1)
  })
})

describe('handDealSwaps', () => {
  function stage(count = 3) {
    return { path: pathLayer(), hand: hand(count) }
  }

  function returnOf(stops) {
    return tweenOf(stops[2]).parent
  }

  test('Back brings the round cards in only once the grid is nearly gone', () => {
    const { path, hand } = stage()
    const swaps = handDealSwaps(() => false, vi.fn())

    swaps.hand.onLeave(hand.el, vi.fn())
    const leave = tweenOf(hand.tiles[0]).parent
    swaps.path.onEnter(path.layer, vi.fn())

    expect(returnOf(path.stops).delay()).toBeCloseTo(leave.duration() - RETURN_OVERLAP)
    expect(leave.duration()).toBeGreaterThan(2 * TILE_LEAVE_STAGGER + RETURN_OVERLAP)
  })

  test('Back mid-drop waits only for what is left of the grid', () => {
    const { path, hand } = stage()
    const swaps = handDealSwaps(() => false, vi.fn())

    swaps.hand.onLeave(hand.el, vi.fn())
    const leave = tweenOf(hand.tiles[0]).parent
    leave.time(leave.duration())
    swaps.path.onEnter(path.layer, vi.fn())

    expect(returnOf(path.stops).delay()).toBe(0)
  })

  test('Back returns the round cards at once under reduced motion', () => {
    const { path, hand } = stage()
    const swaps = handDealSwaps(() => true, vi.fn())

    swaps.hand.onLeave(hand.el, vi.fn())
    swaps.path.onEnter(path.layer, vi.fn())

    expect(returnOf(path.stops).delay()).toBe(0)
  })

  test('a Back mid-Deal hands the cards back from where they are', () => {
    const { path } = stage()
    const swaps = handDealSwaps(() => false, vi.fn())

    swaps.path.onLeave(path.layer, vi.fn())
    tweenOf(path.stops[2]).progress(0.5)
    swaps.path.onEnter(path.layer, vi.fn())

    const tweens = gsap.getTweensOf(path.stops[2])
    expect(tweens).toHaveLength(1)
    expect(tweens[0].vars).toMatchObject({ y: 0, yPercent: 0 })
  })

  test('a Deal mid-Back flies the cards out from where they are', () => {
    const { path } = stage()
    const swaps = handDealSwaps(() => false, vi.fn())

    swaps.path.onEnter(path.layer, vi.fn())
    swaps.path.onLeave(path.layer, vi.fn())

    const tweens = gsap.getTweensOf(path.stops[2])
    expect(tweens).toHaveLength(1)
    expect(tweens[0].vars).toMatchObject({ yPercent: -100 })
  })

  test('a Back mid-rise drops the tiles from where they are', () => {
    const { hand } = stage()
    const swaps = handDealSwaps(() => false, vi.fn())

    swaps.hand.onEnter(hand.el, vi.fn())
    swaps.hand.onLeave(hand.el, vi.fn())

    expect(gsap.getTweensOf(hand.tiles[0])).toHaveLength(1)
    expect(tweenOf(hand.tiles[0]).vars).toMatchObject({ opacity: 0 })
    expect(hand.tiles[0].style.opacity).toBe('0')
  })

  test('Deal ticks only once under reduced motion', () => {
    const { hand } = stage(5)
    const { tick, ticks } = ticker()

    handDealSwaps(() => true, tick).hand.onEnter(hand.el, vi.fn())

    expect(ticks()).toBe(1)
  })

  test('reads reduced motion at play time', () => {
    const { path } = stage()

    handDealSwaps(() => true, vi.fn()).path.onLeave(path.layer, vi.fn())

    expect(tweenOf(path.stops[2]).vars.duration).toBe(0)
  })

  test('calls done once the rise completes', async () => {
    const { hand } = stage()
    const done = vi.fn()

    handDealSwaps(() => false, vi.fn()).hand.onEnter(hand.el, done)
    await flushPromises()
    expect(done).not.toHaveBeenCalled()

    tweenOf(hand.tiles[0]).parent.progress(1)
    await flushPromises()

    expect(done).toHaveBeenCalledOnce()
  })
})

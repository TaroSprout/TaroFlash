import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { gsap } from 'gsap'
import { flushPromises } from '@vue/test-utils'
import {
  FLY_AWAY_DURATION,
  TILE_STAGGER,
  TILE_STAGGER_SPREAD,
  handTilesEnter,
  handTilesLeave,
  handTilesSwap,
  roundPathEnter,
  roundPathLeave,
  roundPathSwap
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

  test('fades the line layer back in', () => {
    const { layer, line } = pathLayer()

    roundPathEnter(layer)

    expect(tweenOf(line).vars.startAt).toBeUndefined()
    expect(tweenOf(line).vars).toMatchObject({ opacity: 1 })
  })
})

describe('roundPathSwap', () => {
  test('a Back mid-Deal hands the cards back from where they are', () => {
    const { layer, stops } = pathLayer()
    const swap = roundPathSwap(() => false)

    swap.onLeave(layer, vi.fn())
    gsap.getTweensOf(stops[2])[0].progress(0.5)
    swap.onEnter(layer, vi.fn())

    const tweens = gsap.getTweensOf(stops[2])
    expect(tweens).toHaveLength(1)
    expect(tweens[0].vars).toMatchObject({ y: 0, yPercent: 0 })
  })

  test('reads reduced motion at play time', () => {
    const { layer, stops } = pathLayer()
    const swap = roundPathSwap(() => true)

    swap.onLeave(layer, vi.fn())

    expect(gsap.getTweensOf(stops[2])[0].vars.duration).toBe(0)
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

  test('tightens the stagger so a full hand still lands quickly', () => {
    const { el } = hand(20)

    const tween = handTilesEnter(el)

    expect(tween.vars.stagger).toBeCloseTo(TILE_STAGGER_SPREAD / 19)
  })

  test('drops the stagger when instant', () => {
    const { el, tiles } = hand()

    const tween = handTilesEnter(el, { instant: true })

    expect(tween.vars).toMatchObject({ duration: 0, stagger: 0 })
    expect(tiles[0].style.opacity).toBe('')
  })
})

describe('handTilesLeave', () => {
  test('drops the tiles away in reverse order', () => {
    const { el, tiles } = hand()

    handTilesLeave(el)

    const tween = tweenOf(tiles[0])
    expect(tween.vars).toMatchObject({ opacity: 0, ease: 'in' })
    expect(tween.vars.stagger).toMatchObject({ each: TILE_STAGGER, from: 'end' })
  })
})

describe('handTilesSwap', () => {
  test('a Back mid-rise drops the tiles from where they are', () => {
    const { el, tiles } = hand()
    const swap = handTilesSwap(() => false)

    swap.onEnter(el, vi.fn())
    swap.onLeave(el, vi.fn())

    expect(gsap.getTweensOf(tiles[0])).toHaveLength(1)
    expect(tweenOf(tiles[0]).vars).toMatchObject({ opacity: 0 })
  })

  test('calls done once the rise completes', async () => {
    const { el, tiles } = hand()
    const done = vi.fn()

    handTilesSwap(() => false).onEnter(el, done)
    await flushPromises()
    expect(done).not.toHaveBeenCalled()

    tweenOf(tiles[0]).progress(1)
    await flushPromises()

    expect(done).toHaveBeenCalledOnce()
  })
})

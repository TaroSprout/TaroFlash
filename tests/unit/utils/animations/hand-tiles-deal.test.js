import { describe, test, expect, afterEach } from 'vite-plus/test'
import { gsap } from 'gsap'
import { hand, marked, ticker, tilesTweenOf, tweenOf } from '@tests/helpers/deal-stage'
import { FLY_AWAY_DURATION } from '@/utils/animations/round-path-deal'
import {
  TILE_LEAVE_STAGGER,
  TILE_LEAVE_STAGGER_SPREAD,
  TILE_RISE_DELAY,
  TILE_STAGGER,
  TILE_STAGGER_SPREAD,
  handTilesEnter,
  handTilesLeave
} from '@/utils/animations/hand-tiles-deal'

afterEach(() => {
  gsap.globalTimeline.clear()
  document.body.innerHTML = ''
})

function ordered(orders) {
  const { el, tiles } = hand(orders.length)
  tiles.forEach((tile, index) => tile.setAttribute('data-deal-order', String(orders[index])))
  const by_order = [...tiles].sort(
    (a, b) => Number(a.dataset.dealOrder) - Number(b.dataset.dealOrder)
  )

  return { el, tiles, by_order }
}

function firstSeen(count) {
  return (_root, tile) => Array.from(tile.parentElement.children).indexOf(tile) < count
}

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

  test('raises and ticks only the tiles in sight', () => {
    const { el, tiles } = hand(6)
    const { tick, ticks } = ticker()

    const rise = handTilesEnter(el, { tick, seen: firstSeen(3) })

    expect(tilesTweenOf(rise).targets()).toEqual(tiles.slice(0, 3))
    expect(gsap.getTweensOf(tiles[3])).toHaveLength(0)
    rise.progress(1)
    expect(ticks()).toBe(3)
  })

  test('spreads the stagger across the tiles in sight only', () => {
    const { el } = hand(20)

    const tween = tilesTweenOf(handTilesEnter(el, { seen: firstSeen(3) }))

    expect(tween.vars.stagger).toBe(TILE_STAGGER)
  })

  test('raises the tiles in their deal order, not their place in the page', () => {
    const { el, by_order } = ordered([0, 2, 4, 1, 3, 5])

    expect(tilesTweenOf(handTilesEnter(el)).targets()).toEqual(by_order)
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

  test('drops the tiles in the reverse of their deal order', () => {
    const { el, by_order } = ordered([0, 2, 4, 1, 3, 5])

    const drop = handTilesLeave(el)
    drop.time(TILE_LEAVE_STAGGER * 1.5)

    const [first, , , , fifth, last] = by_order.map((tile) => gsap.getProperty(tile, 'opacity'))
    expect(tilesTweenOf(drop).targets()).toEqual(by_order)
    expect(last).toBeLessThan(fifth)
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

  test('drops and ticks only the tiles in sight', () => {
    const { el, tiles } = hand(6)
    const { tick, ticks } = ticker()

    const drop = handTilesLeave(el, { tick, seen: firstSeen(3) })

    expect(tilesTweenOf(drop).targets()).toEqual(tiles.slice(0, 3))
    drop.progress(1)
    expect(ticks()).toBe(3)
  })

  test('hides the tiles out of sight at once', () => {
    const { el, tiles } = hand(6)

    handTilesLeave(el, { seen: firstSeen(3) }).time(0.001)

    expect(tiles[5].style.opacity).toBe('0')
    expect(tiles[0].style.opacity).not.toBe('0')
  })

  test('ticks once, not once per tile, when instant', () => {
    const { el } = hand(5)
    const { tick, ticks } = ticker()

    handTilesLeave(el, { instant: true, tick })

    expect(ticks()).toBe(1)
  })
})

function withSlots(el, count = 3) {
  return marked(el, 'data-deal-slot', count)
}

describe('the loadout slots', () => {
  test('drop in from above alongside the tiles', () => {
    const { el } = hand()
    const slots = withSlots(el)

    handTilesEnter(el)

    const tween = tweenOf(slots[0])
    expect(tween.targets()).toEqual(slots)
    expect(tween.vars.startAt).toMatchObject({ opacity: 0 })
    expect(tween.vars.startAt.y).toBeLessThan(0)
    expect(tween.vars).toMatchObject({ y: 0, opacity: 1, ease: 'spring', delay: TILE_RISE_DELAY })
  })

  test('lift away upward as the tiles drop', () => {
    const { el } = hand()
    const slots = withSlots(el)

    handTilesLeave(el)

    const tween = tweenOf(slots[0])
    expect(tween.targets()).toEqual(slots)
    expect(tween.vars.y).toBeLessThan(0)
    expect(tween.vars).toMatchObject({ opacity: 0, ease: 'out' })
  })

  test('land and leave at once when instant', () => {
    const { el } = hand()
    const slots = withSlots(el)

    handTilesEnter(el, { instant: true })
    expect(slots[0].style.opacity).toBe('')

    handTilesLeave(el, { instant: true })
    expect(slots[0].style.opacity).toBe('0')
  })

  test('leave the tile tween first in the timeline', () => {
    const { el, tiles } = hand()
    withSlots(el)

    expect(tilesTweenOf(handTilesEnter(el)).targets()).toEqual(tiles)
    expect(tilesTweenOf(handTilesLeave(el)).targets()).toEqual(tiles)
  })
})

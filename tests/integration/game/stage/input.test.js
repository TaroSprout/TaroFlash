import { describe, test, expect, beforeAll, beforeEach, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import { effectScope, h, nextTick, shallowRef } from 'vue'
import { _resetGestureState } from '@/composables/ui/gestures'
import { useTrack } from '@/game/stage'
import { registerMotionEases } from '@/utils/motion/eases'
import { motionStoreStub } from '@tests/fixtures/motion'
import { pointerDown } from '@tests/helpers/pointer'
import { GameStage } from '@tests/support/game/stage/stage'

const motion = vi.hoisted(() => ({ prefers_reduced_motion: false }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub(motion) }))

const Label = {
  props: ['name'],
  render() {
    return h('span', this.name)
  }
}

const HOME = { x: 100, y: 200, tilt: 10, scale: 0.5 }
const AWAY = { x: 300, y: 400, tilt: 0, scale: 1 }
const START = { x: 10, y: 10 }
const SIDEWAYS = { axis: 'x', tilt: 0.1, back: { duration: 0.15, ease: 'none' } }

let stage

function objectAt(id, placement, actions) {
  return {
    id,
    component: Label,
    props: { name: id },
    placement: { ...HOME, depth: 0, ...placement },
    ...actions
  }
}

function actions() {
  return { onTap: vi.fn(), onSwipe: vi.fn() }
}

function mountStage(...arrangement) {
  stage = GameStage.mount({ props: { arrangement }, attachTo: document.body })
}

function mountBox() {
  const box = actions()
  mountStage(objectAt('box', {}, box))

  return box
}

function mountPair() {
  const pair = { box: actions(), book: actions() }
  mountStage(objectAt('box', {}, pair.box), objectAt('book', {}, pair.book))

  return pair
}

function rearrange(...arrangement) {
  return stage.setProps({ arrangement })
}

function from(pose, dx, dy) {
  return { ...pose, x: pose.x + dx, y: pose.y + dy }
}

function press(name, options) {
  vi.advanceTimersByTime(1)

  return pointerDown(stage.object(name), START, options)
}

function drag(name, dx, dy, options) {
  const pointer = press(name, options)
  pointer.move(from(START, dx, dy))

  return pointer
}

function expectNoAction({ onTap, onSwipe }) {
  expect(onTap).not.toHaveBeenCalled()
  expect(onSwipe).not.toHaveBeenCalled()
}

beforeAll(registerMotionEases)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  motion.prefers_reduced_motion = false
})

afterEach(() => {
  stage.unmount()
  _resetGestureState()
  vi.useRealTimers()
})

describe('tapping', () => {
  test('runs only the tapped object’s action, once, and leaves it at rest', () => {
    const { box, book } = mountPair()

    press('box').up()

    expect(box.onTap).toHaveBeenCalledTimes(1)
    expect(box.onSwipe).not.toHaveBeenCalled()
    expectNoAction(book)
    expect(stage.pose_of('box')).toEqual(HOME)
    expect(stage.moves_of('box')).toEqual([])
  })

  test.each([
    [9, -9, 1],
    [10, 0, 0],
    [0, -10, 0]
  ])('a wobble of %ipx by %ipx taps %i times', (dx, dy, taps) => {
    const box = mountBox()

    drag('box', dx, dy).up()

    expect(box.onTap).toHaveBeenCalledTimes(taps)
  })

  test('works straight after a touch swipe, which sends no click', () => {
    const { book } = mountPair()
    drag('box', 80, 0).up()

    press('book').up()

    expect(book.onTap).toHaveBeenCalledTimes(1)
  })

  test('a second finger landing on another object doesn’t redirect the tap', () => {
    const { box, book } = mountPair()

    const finger = press('box')
    press('book')
    finger.up()

    expect(box.onTap).toHaveBeenCalledTimes(1)
    expectNoAction(book)
  })

  test.each([
    ['let go', 'up', 1],
    ['cancelled', 'cancel', 0]
  ])('an object pressed mid-move and %s still reaches its place', async (_, release, taps) => {
    const box = mountBox()
    await rearrange(objectAt('box', AWAY, box))
    stage.moves_of('box')[0].progress(0.5)

    const finger = press('box')
    expect(stage.moves_of('box')).toEqual([])
    finger[release]()

    expect(box.onTap).toHaveBeenCalledTimes(taps)
    expect(box.onSwipe).not.toHaveBeenCalled()
    const [move] = stage.moves_of('box')
    move.progress(1)
    expect(stage.pose_of('box')).toEqual(AWAY)
  })
})

describe('dragging', () => {
  test('moves the object by the pointer’s travel, keeping its tilt and scale', () => {
    mountBox()

    drag('box', 30, 5).move(from(START, 70, -20))

    expect(stage.pose_of('box')).toEqual(from(HOME, 70, -20))
  })

  test('an object without a swipe action stays put, and isn’t tapped', () => {
    const onTap = vi.fn()
    mountStage(objectAt('box', {}, { onTap }))

    drag('box', 80, 0).up()

    expect(onTap).not.toHaveBeenCalled()
    expect(stage.pose_of('box')).toEqual(HOME)
  })

  test('an object grabbed mid-move follows from where it is, its old move gone', async () => {
    const box = mountBox()
    await rearrange(objectAt('box', AWAY, box))
    stage.moves_of('box')[0].progress(0.5)
    const midway = stage.pose_of('box')

    drag('box', 20, 20)

    expect(midway.x).toBeGreaterThan(HOME.x)
    expect(stage.pose_of('box')).toEqual(from(midway, 20, 20))
    expect(stage.moves_of('box')).toEqual([])
  })

  test('a new arrangement moves the others at once, and the held object when let go', async () => {
    const { box, book } = mountPair()
    const finger = drag('box', 30, 0)

    await rearrange(objectAt('box', AWAY, box), objectAt('book', AWAY, book))
    expect(stage.moves_of('book')).toHaveLength(1)
    expect(stage.moves_of('box')).toEqual([])

    finger.move(from(START, 40, 0))
    finger.up()
    expect(stage.pose_of('box')).toEqual(from(HOME, 40, 0))

    const [move] = stage.moves_of('box')
    move.progress(1)
    expect(stage.pose_of('box')).toEqual(AWAY)
  })

  test('with reduced motion it follows the pointer, then lands without travelling', () => {
    motion.prefers_reduced_motion = true
    mountBox()

    const finger = drag('box', 30, 0)
    expect(stage.pose_of('box')).toEqual(from(HOME, 30, 0))
    finger.up()

    expect(stage.pose_of('box')).toEqual(HOME)
    expect(stage.moves_of('box')).toEqual([])
  })

  test('a second finger doesn’t change which object is held, nor leave one for bare cloth', () => {
    const { box } = mountPair()
    const finger = drag('box', 30, 0)
    const second = drag('book', 0, 30)
    finger.move(from(START, 4, 0))
    expect(stage.pose_of('box')).toEqual(from(HOME, 4, 0))

    finger.up()
    second.up()
    pointerDown(stage.root.element, START).move(from(START, 80, 0))

    expectNoAction(box)
    expect(stage.pose_of('book')).toEqual(HOME)
  })

  test('a right-button press picks nothing up', () => {
    const box = mountBox()

    const mouse = drag('box', 80, 0, { button: 2 })
    expect(stage.pose_of('box')).toEqual(HOME)
    mouse.up()

    expectNoAction(box)
  })

  test('the browser’s own image drag never starts', () => {
    mountBox()
    const dragstart = new Event('dragstart', { bubbles: true, cancelable: true })

    const allowed = stage.object('box').dispatchEvent(dragstart)

    expect(allowed).toBe(false)
  })
})

describe('swiping', () => {
  test('past 50px runs the swipe action once, and no tap even when a click follows', () => {
    const box = mountBox()

    drag('box', 10, -51).up()
    stage.object('box').click()

    expect(box.onSwipe.mock.calls).toEqual([['up']])
    expect(box.onTap).not.toHaveBeenCalled()
  })

  test('a swipe action that rearranges the stage sends the object on from where it is', async () => {
    const onSwipe = vi.fn(() => rearrange(objectAt('box', AWAY, { onSwipe })))
    mountStage(objectAt('box', {}, { onSwipe }))

    drag('box', 80, 0).up()
    await onSwipe.mock.results[0].value

    const moves = stage.moves_of('box')
    expect(moves).toHaveLength(1)
    expect(stage.pose_of('box')).toEqual(from(HOME, 80, 0))
    moves[0].progress(1)
    expect(stage.pose_of('box')).toEqual(AWAY)
  })

  test.each([
    ['short', 50, 'up'],
    ['cancelled', 80, 'cancel']
  ])('a %s drag runs nothing, and the object returns', (_, distance, release) => {
    const box = mountBox()

    drag('box', distance, 0)[release]()

    expectNoAction(box)
    const [move] = stage.moves_of('box')
    move.progress(1)
    expect(stage.pose_of('box')).toEqual(HOME)
  })

  test('a drag out and back runs nothing, even when a click follows', () => {
    const box = mountBox()

    const mouse = drag('box', 80, 0)
    mouse.move(START)
    mouse.up()
    stage.object('box').click()

    expectNoAction(box)
    expect(stage.pose_of('box')).toEqual(HOME)
  })

  test('an object removed mid-drag runs nothing, and the next drag works', async () => {
    const { box, book } = mountPair()
    const finger = drag('box', 80, 0)

    await rearrange(objectAt('book', {}, book))
    finger.up()
    drag('book', 0, 80).up()

    expectNoAction(box)
    expect(book.onSwipe.mock.calls).toEqual([['down']])
  })
})

describe('dragging sideways only', () => {
  function sideways(placement, options) {
    return objectAt('box', placement, { ...actions(), onAim: vi.fn(), drag: SIDEWAYS, ...options })
  }

  test('ignores vertical travel, and tilts from the angle it was grabbed at', () => {
    const box = sideways()
    mountStage(box)

    const finger = drag('box', 60, 200)
    expect(stage.pose_of('box')).toEqual({ ...from(HOME, 60, 0), tilt: HOME.tilt + 6 })
    finger.up()

    expect(box.onSwipe.mock.calls).toEqual([['right']])
  })

  test('a vertical drag is neither a tap nor a swipe', () => {
    const box = sideways()
    mountStage(box)

    drag('box', 0, 200).up()

    expectNoAction(box)
  })

  test('let go short, it returns with its own move, even on a journey', () => {
    const journey = { to: 'current', duration: 0.3, ease: 'out', onStart: vi.fn() }
    mountStage(sideways({}, { journey }))

    drag('box', 40, 0).up()

    const [move] = stage.moves_of('box')
    expect(move.duration()).toBe(0.15)
    expect(move.vars.ease).toBe('none')
    move.progress(1)
    expect(stage.pose_of('box')).toEqual(HOME)
    expect(journey.onStart).not.toHaveBeenCalled()
  })

  test('a swipe that gives it a new destination sends it there from where it was let go', async () => {
    const waiting = { to: 'current', duration: 0.3, ease: 'out' }
    const leaving = { to: 'passed', duration: 0.25, ease: 'none' }
    const onSwipe = vi.fn(() => rearrange(sideways(AWAY, { journey: leaving })))
    mountStage(sideways({}, { journey: waiting, onSwipe }))

    drag('box', 80, 0).up()
    await onSwipe.mock.results[0].value

    const [move] = stage.moves_of('box')
    expect(move.duration()).toBe(0.25)
    expect(stage.pose_of('box')).toEqual({ ...from(HOME, 80, 0), tilt: HOME.tilt + 8 })
  })

  test('once tapped, a new place for the same destination is still taken at once', async () => {
    const journey = { to: 'current', duration: 0.3, ease: 'out' }
    mountStage(sideways({}, { journey }))
    press('box').up()

    await rearrange(sideways(AWAY, { journey }))

    expect(stage.pose_of('box')).toEqual(AWAY)
    expect(stage.moves_of('box')).toEqual([])
  })

  test('aiming runs on each change of direction: out, back, and straight across', () => {
    const { onAim, ...box } = sideways()
    mountStage({ ...box, onAim })
    const finger = press('box')
    const counts = [50, 51, 90, 50, 51, -51].map((dx) => {
      finger.move(from(START, dx, 0))
      return onAim.mock.calls.length
    })

    expect(counts).toEqual([0, 1, 1, 2, 3, 4])
  })

  test.each(['up', 'cancel'])(
    'aiming stays silent on %s, and starts afresh next drag',
    (release) => {
      const box = sideways()
      mountStage(box)

      drag('box', 80, 0)[release](START)
      expect(box.onAim).toHaveBeenCalledTimes(1)

      drag('box', 80, 0)
      expect(box.onAim).toHaveBeenCalledTimes(2)
    }
  )
})

describe('riding a track', () => {
  const NAMES = ['box', 'book', 'cup']
  const GRIP = 30

  let scope, track, onTap, arrangement, row, offered, isCovered

  function rowLook(steps, gap = 150) {
    const scale = 1 - 0.5 * Math.min(Math.abs(steps), 1)

    return { x: 200 + gap * steps, y: 200, tilt: 0, scale }
  }

  function makeTrack() {
    return scope.run(() => useTrack({ stops: () => NAMES }))
  }

  function rowOn(row_track, gap) {
    return { x: row_track, lookAt: (stop, { x }) => rowLook(stop - x, gap) }
  }

  function boxes(names = NAMES, on = row) {
    return names.map((id, stop) => ({
      id,
      component: Label,
      props: { name: id },
      onTap: () => onTap(stop),
      depth: 0,
      ride: { row: on, stop }
    }))
  }

  function grab(name) {
    const { x, scale } = stage.pose_of(name)
    vi.advanceTimersByTime(1)

    return pointerDown(stage.object(name), { x: x + GRIP * scale, y: 0 })
  }

  function gripAt(name, pointer_x) {
    const { x, scale } = stage.pose_of(name)

    return (pointer_x - x) / scale
  }

  function finishMoves() {
    for (const move of gsap.globalTimeline.getChildren()) move.progress(1)
  }

  beforeEach(() => {
    scope = effectScope()
    track = makeTrack()
    row = rowOn(track)
    onTap = vi.fn(track.settleOn)
    arrangement = shallowRef(boxes())
    offered = shallowRef(row)
    isCovered = () => false
    const props = () => ({ arrangement: arrangement.value, row: offered.value })
    stage = GameStage.mount_within(
      () => h(GameStage.component, { ...props(), isCovered: (spot) => isCovered(spot) }),
      { attachTo: document.body }
    )
  })

  afterEach(() => scope.stop())

  test('the held box stays under the pointer as it changes size', () => {
    const finger = grab('book')

    for (const x of [340, 300, 230, 190]) {
      finger.move({ x, y: 0 })
      expect(gripAt('book', x)).toBeCloseTo(GRIP, 1)
    }

    expect(stage.pose_of('book').scale).toBeGreaterThan(0.8)
    expect(track.selected_stop.value).toBe(0)
  })

  test('a drag let go slowly settles on the nearest box, and isn’t a tap', () => {
    const finger = grab('book')
    finger.move({ x: 240, y: 0 })
    vi.advanceTimersByTime(200)
    finger.up()

    expect(track.selected_stop.value).toBe(1)
    expect(onTap).not.toHaveBeenCalled()
    finishMoves()
    expect(stage.pose_of('book')).toEqual(rowLook(0))
  })

  test('a cancelled drag goes back to the chosen box', () => {
    const finger = grab('book')
    finger.move({ x: 240, y: 0 })
    finger.cancel()
    finishMoves()

    expect(track.selected_stop.value).toBe(0)
    expect(stage.pose_of('box')).toEqual(rowLook(0))
  })

  test('a tap sends the row to that box', () => {
    grab('cup').up()
    finishMoves()

    expect(onTap.mock.calls).toEqual([[2]])
    expect(stage.pose_of('cup')).toEqual(rowLook(0))
  })

  test('drawing the stage again mid-drag keeps hold of the row', async () => {
    const finger = grab('book')
    finger.move({ x: 300, y: 0 })

    arrangement.value = boxes()
    await nextTick()
    finishMoves()
    finger.move({ x: 230, y: 0 })

    expect(gripAt('book', 230)).toBeCloseTo(GRIP, 1)
  })

  test('the held box going lets go of the row, which sits on the chosen box', async () => {
    const finger = grab('cup')
    finger.move({ x: 240, y: 0 })

    arrangement.value = boxes(['box', 'book'])
    await nextTick()
    finger.move({ x: 100, y: 0 })
    finger.up()
    finishMoves()

    expect(track.selected_stop.value).toBe(0)
    expect(stage.pose_of('box')).toEqual(rowLook(0))
  })

  test('the held box moving to a spot lets go of the row, which settles on the chosen box', async () => {
    const finger = grab('cup')
    finger.move({ x: 240, y: 0 })

    arrangement.value = [...boxes(['box', 'book']), objectAt('cup', AWAY)]
    await nextTick()
    finger.move({ x: 100, y: 0 })
    finger.up()
    finishMoves()

    expect(track.selected_stop.value).toBe(0)
    expect(stage.pose_of('box')).toEqual(rowLook(0))
    expect(stage.pose_of('cup')).toEqual(AWAY)
  })

  test('an object held off the track that joins it is let go, and lands on its place', async () => {
    const [box, book, cup] = boxes()
    arrangement.value = [box, book, objectAt('cup', AWAY, actions())]
    await nextTick()
    finishMoves()
    const finger = drag('cup', 40, 0)

    arrangement.value = [box, book, cup]
    await nextTick()
    finger.move({ x: 90, y: 10 })
    finger.up()
    finishMoves()

    expect(track.selected_stop.value).toBe(0)
    expect(stage.pose_of('cup')).toEqual(rowLook(2))
  })

  function grabCloth(x) {
    vi.advanceTimersByTime(1)

    return pointerDown(stage.root.element, { x, y: 0 })
  }

  test('a drag on the cloth moves the nearest box by the same distance, and can flick the row', () => {
    const finger = grabCloth(1200)

    finger.move({ x: 1140, y: 0 })
    expect(stage.pose_of('cup').x).toBeCloseTo(rowLook(2).x - 60)

    vi.advanceTimersByTime(200)
    finger.move({ x: 1080, y: 0 })
    finger.up()
    expect(track.selected_stop.value).toBeGreaterThan(0)
  })

  test('a tap on the cloth selects nothing', () => {
    grabCloth(1200).up()
    finishMoves()

    expect(onTap).not.toHaveBeenCalled()
    expect(track.selected_stop.value).toBe(0)
    expect(stage.pose_of('box')).toEqual(rowLook(0))
  })

  test('a long drag on the cloth never aims or swipes a box', async () => {
    const riding = { onSwipe: vi.fn(), onAim: vi.fn() }
    arrangement.value = boxes().map((box) => ({ ...box, ...riding }))
    await nextTick()
    const finger = grabCloth(1200)

    for (const x of [1100, 1000, 1150]) finger.move({ x, y: 0 })
    expect(stage.pose_of('cup').x).toBeCloseTo(rowLook(2).x - 50)
    finger.move({ x: 1000, y: 0 })
    finger.up()

    expect(riding.onSwipe).not.toHaveBeenCalled()
    expect(riding.onAim).not.toHaveBeenCalled()
  })

  test('the row being withdrawn mid-drag on the cloth settles it on the chosen box', async () => {
    const finger = grabCloth(1200)
    finger.move({ x: 1000, y: 0 })
    expect(stage.pose_of('cup').x).toBeCloseTo(rowLook(2).x - 200)

    offered.value = null
    await nextTick()
    finger.move({ x: 900, y: 0 })
    finger.up()
    finishMoves()

    expect(track.selected_stop.value).toBe(0)
    expect(stage.pose_of('box')).toEqual(rowLook(0))
  })

  test('a new row on the same track mid-drag on the cloth keeps hold', async () => {
    const finger = grabCloth(1200)
    finger.move({ x: 1140, y: 0 })

    offered.value = rowOn(track, 250)
    arrangement.value = boxes(NAMES, offered.value)
    await nextTick()
    finishMoves()
    finger.move({ x: 1080, y: 0 })

    expect(stage.pose_of('cup').x).toBeCloseTo(rowLook(2).x - 120)
  })

  function scroll(deltaX, deltaY = 0, options) {
    const init = { deltaX, deltaY, bubbles: true, cancelable: true, ...options }
    const wheel = new WheelEvent('wheel', init)
    stage.object('box').dispatchEvent(wheel)

    return wheel.defaultPrevented
  }

  function useFakeRest() {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
  }

  test('a sideways scroll moves the nearest box by its distance, and settles once it stops', () => {
    useFakeRest()

    expect(scroll(60)).toBe(true)
    expect(stage.pose_of('box').x).toBeCloseTo(140)
    vi.advanceTimersByTime(100)
    scroll(30)
    vi.advanceTimersByTime(119)
    expect(stage.pose_of('box').x).toBeCloseTo(110)
    expect(track.selected_stop.value).toBe(0)

    vi.advanceTimersByTime(1)
    finishMoves()
    expect(track.selected_stop.value).toBe(1)
    expect(stage.pose_of('book')).toEqual(rowLook(0))
  })

  test.each([
    ['first', 'box', -1, 0],
    ['last', 'cup', 1, 2]
  ])('scrolled past the %s box, the row resists, then returns', (_, name, direction, stop) => {
    useFakeRest()
    scroll(600 * direction)
    vi.advanceTimersByTime(120)
    finishMoves()

    scroll(100 * direction)
    const overshoot = (rowLook(0).x - stage.pose_of(name).x) * direction
    expect(overshoot).toBeGreaterThan(0)
    expect(overshoot).toBeLessThan(100)

    vi.advanceTimersByTime(120)
    finishMoves()
    expect(stage.pose_of(name)).toEqual(rowLook(0))
    expect(track.selected_stop.value).toBe(stop)
  })

  test('with no row offered, cloth and trackpad do nothing, and a dragged box still moves its row', async () => {
    useFakeRest()
    offered.value = null
    await nextTick()

    const finger = grabCloth(1200)
    finger.move({ x: 1100, y: 0 })
    finger.up()
    expect(scroll(60)).toBe(false)
    vi.advanceTimersByTime(120)
    finishMoves()
    expect(NAMES.map((name) => stage.pose_of(name))).toEqual([0, 1, 2].map((stop) => rowLook(stop)))

    grab('book').move({ x: 230, y: 0 })
    expect(gripAt('book', 230)).toBeCloseTo(GRIP, 1)
    expect(stage.pose_of('box').x).toBeLessThan(rowLook(0).x)
  })

  test.each([
    ['cloth', () => grabCloth(200).move({ x: 140, y: 0 })],
    ['trackpad', () => scroll(60)]
  ])('the %s moves only the offered row, not another track’s', async (_, pull) => {
    useFakeRest()
    const other_row = rowOn(makeTrack())
    arrangement.value = [...boxes(['card'], other_row), ...boxes()]
    await nextTick()

    pull()

    expect(stage.pose_of('box').x).toBeCloseTo(140)
    expect(stage.pose_of('card')).toEqual(rowLook(0))
  })

  const down_page = (distance) => scroll(0, distance)
  const up_page = (distance) => scroll(0, -distance)

  function swipeTrackpad(peak, scrollBy = scroll) {
    const speeding_up = [0.3, 0.7, 1].map((share) => peak * share)
    const dying_down = Array.from({ length: 60 }, (_, event) => peak * 0.94 ** (event + 1))

    for (const distance of [...speeding_up, ...dying_down]) {
      vi.advanceTimersByTime(16)
      scrollBy(distance)
    }
  }

  test.each([
    ['a normal trackpad swipe moves one box along', 20, 1],
    ['a hard one breaks free', 60, 2]
  ])('%s, and its momentum doesn’t drift the row', (_, peak, stop) => {
    useFakeRest()

    swipeTrackpad(peak)
    finishMoves()

    expect(track.selected_stop.value).toBe(stop)
    expect(stage.pose_of(NAMES[stop])).toEqual(rowLook(0))
  })

  test('a second trackpad swipe during the first one’s momentum moves another box', () => {
    useFakeRest()
    swipeTrackpad(20)
    finishMoves()

    swipeTrackpad(20)
    finishMoves()

    expect(track.selected_stop.value).toBe(2)
  })

  test('a mostly vertical scroll, or one while the row is held, does nothing', () => {
    expect(scroll(20, 40)).toBe(false)

    grab('box')
    expect(scroll(60)).toBe(false)
    expect(stage.pose_of('box')).toEqual(rowLook(0))
  })

  function clearRow() {
    arrangement.value = []
    offered.value = null
  }

  test.each([
    ['pressed', () => grab('box')],
    ['cleared away', clearRow]
  ])('a scrolled row that is %s is left alone', async (_, interrupt) => {
    useFakeRest()
    scroll(100)

    interrupt()
    await nextTick()
    vi.advanceTimersByTime(500)

    expect(track.selected_stop.value).toBe(0)
  })

  describe('with a track up and down as well', () => {
    const SPAN = 400

    let down, locked

    beforeEach(async () => {
      const options = { stops: () => ['table', 'box'], swipeAfter: () => 50 / SPAN }
      down = scope.run(() => useTrack(options))
      locked = null
      offered.value = {
        x: track,
        y: { track: down, span: SPAN },
        isLocked: (axis) => axis === locked,
        lookAt: (stop, { x, y }) => ({ ...rowLook(stop - x), y: 200 - SPAN * y })
      }
      arrangement.value = [...boxes(NAMES, offered.value), objectAt('icon')]
      await nextTick()
      finishMoves()
    })

    function dragFrom(el, dx, dy) {
      vi.advanceTimersByTime(1)
      const finger = pointerDown(el, { x: 200, y: 500 })
      finger.move({ x: 200 + dx, y: 500 + dy })

      return finger
    }

    test.each(['box', 'icon'])('a drag up from the %s moves the row with the finger', (name) => {
      dragFrom(stage.object(name), 0, -120)

      expect(stage.pose_of('cup')).toEqual({ ...rowLook(2), y: 80 })
      expect(stage.pose_of('icon')).toEqual(HOME)
    })

    test('a drag keeps to the way it started, whichever way it goes next', () => {
      const up = dragFrom(stage.root.element, 1, -4)
      up.move({ x: 20, y: 400 })
      expect([track.at(), down.at()]).toEqual([0, 0.25])
      up.cancel()
      finishMoves()

      dragFrom(stage.root.element, -4, 1).move({ x: 125, y: 200 })
      expect(track.at()).toBeCloseTo(0.5)
      expect(down.at()).toBe(0)
    })

    test('a drag along a locked axis moves nothing', () => {
      locked = 'x'

      const finger = dragFrom(stage.object('box'), -80, 0)
      finger.move({ x: 60, y: 300 })
      finger.up()

      expect([track.at(), down.at()]).toEqual([0, 0])
    })

    test('a press catches it on its way up, and a tap lets it carry on', () => {
      down.settleOn(1)
      for (const move of gsap.globalTimeline.getChildren()) move.progress(0.3)
      const midway = down.at()

      const finger = dragFrom(stage.root.element, 0, 0)
      finishMoves()
      expect(down.at()).toBe(midway)

      finger.up()
      finishMoves()
      expect(down.at()).toBe(1)
    })

    test('a press on a covered box does nothing, but one on a covered resting object still taps', async () => {
      const icon = actions()
      arrangement.value = [...boxes(NAMES, offered.value), objectAt('icon', {}, icon)]
      await nextTick()
      isCovered = () => true

      dragFrom(stage.object('box'), 0, -120).up()
      dragFrom(stage.object('box'), 0, 0).up()
      dragFrom(stage.object('icon'), 0, 0).up()

      expect(down.at()).toBe(0)
      expect(onTap).not.toHaveBeenCalled()
      expect(icon.onTap).toHaveBeenCalledTimes(1)
    })

    test('a scroll down moves one stop however hard, and its momentum never moves it again', () => {
      useFakeRest()

      swipeTrackpad(60, down_page)
      finishMoves()
      expect([track.at(), down.at()]).toEqual([0, 1])

      swipeTrackpad(60, up_page)
      finishMoves()
      expect([track.at(), down.at()]).toEqual([0, 0])
    })

    test.each([
      ['lines', WheelEvent.DOM_DELTA_LINE, 3],
      ['pages', WheelEvent.DOM_DELTA_PAGE, 1]
    ])('one notch of a mouse wheel that counts in %s moves a stop', (_, deltaMode, notch) => {
      useFakeRest()

      scroll(0, notch, { deltaMode })
      vi.advanceTimersByTime(120)
      finishMoves()

      expect(down.at()).toBe(1)
    })

    test('a scroll keeps its axis until it rests, but a clear turn after letting go takes over', () => {
      useFakeRest()
      scroll(0, 20)
      scroll(40, 10)
      expect(track.at()).toBe(0)
      expect(down.at()).toBeCloseTo(30 / SPAN)
      vi.advanceTimersByTime(120)
      finishMoves()

      swipeTrackpad(20, down_page)
      scroll(7, 0)
      expect(track.at()).toBe(0)
      scroll(60, 0)
      expect(track.at()).toBeGreaterThan(0)
    })

    test('a scroll moves nothing along a locked axis, over a cover, or while pinching', () => {
      useFakeRest()
      locked = 'x'
      expect(scroll(60)).toBe(false)
      vi.advanceTimersByTime(120)

      expect(scroll(0, 60, { ctrlKey: true })).toBe(false)
      isCovered = () => true
      expect(scroll(0, 60)).toBe(false)

      expect([track.at(), down.at()]).toEqual([0, 0])
    })
  })
})

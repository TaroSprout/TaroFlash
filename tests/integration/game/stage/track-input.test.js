import { describe, test, expect, beforeAll, beforeEach, afterEach, vi } from 'vite-plus/test'
import { effectScope, h, nextTick, shallowRef } from 'vue'
import { _resetGestureState } from '@/composables/ui/gestures'
import { freely, inSlots, NO_OBSTACLE, useTrack } from '@/game/stage'
import { registerMotionEases } from '@/utils/motion/eases'
import { motionStoreStub } from '@tests/fixtures/motion'
import { pointerDown } from '@tests/helpers/pointer'
import { moves } from '@tests/helpers/unfinished-moves'
import {
  AWAY,
  HOME,
  Label,
  actions,
  from,
  objectAt
} from '@tests/support/game/stage/labelled-object'
import { reachOf } from '@tests/support/game/stage/reach'
import { GameStage } from '@tests/support/game/stage/stage'

const motion = vi.hoisted(() => ({ prefers_reduced_motion: false }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub(motion) }))

const START = { x: 10, y: 10 }

let stage

function press(name, options) {
  vi.advanceTimersByTime(1)

  return pointerDown(stage.object(name), START, options)
}

function drag(name, dx, dy, options) {
  const pointer = press(name, options)
  pointer.move(from(START, dx, dy))

  return pointer
}

beforeAll(registerMotionEases)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  motion.prefers_reduced_motion = false
})

afterEach(() => {
  stage.unmount()
  scope.stop()
  _resetGestureState()
  vi.useRealTimers()
})

const NAMES = ['box', 'book', 'cup']
const GRIP = 30
const FEEL = { hold: 0.5, give: 0.12, snap: 22, lag: 0 }

let scope, track, onTap, arrangement, row, offered, isCovered

function rowLook(steps, gap = 150) {
  const scale = 1 - 0.5 * Math.min(Math.abs(steps), 1)

  return { x: 200 + gap * steps, y: 200, tilt: 0, scale }
}

function makeTrack(grip = inSlots(FEEL)) {
  return scope.run(() => useTrack({ stops: () => NAMES, grip }))
}

function rowOn(row_track, gap) {
  return {
    x: row_track,
    lookAt: (stop, { x }) => rowLook(stop - x, gap),
    reachAt: () => reachOf(100, 200)
  }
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
  for (const move of moves()) move.progress(1)
}

function layRow(grip, obstacle = NO_OBSTACLE) {
  track = makeTrack(grip)
  row = rowOn(track)
  onTap = vi.fn(track.settleOn)
  arrangement = shallowRef(boxes())
  offered = shallowRef(row)
  isCovered = () => false
  const props = () => ({ arrangement: arrangement.value, row: offered.value, obstacle })
  stage = GameStage.mount_within(
    () => h(GameStage.component, { ...props(), isCovered: (spot) => isCovered(spot) }),
    { attachTo: document.body }
  )
}

beforeEach(() => {
  scope = effectScope()
  layRow()
})

test('a cancelled drag goes back to the chosen box', () => {
  const finger = grab('book')
  finger.move({ x: 330, y: 0 })
  expect(stage.pose_of('box').x).toBeLessThan(rowLook(0).x)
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

test('the held box going lets go of the row, which sits on the chosen box', async () => {
  const finger = grab('cup')
  finger.move({ x: 480, y: 0 })
  expect(track.at()).toBeGreaterThan(0)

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
  finger.move({ x: 480, y: 0 })
  expect(track.at()).toBeGreaterThan(0)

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
  finger.move({ x: 1000, y: 0 })
  finger.up()

  expect(track.selected_stop.value).toBeGreaterThan(0)
  expect(riding.onSwipe).not.toHaveBeenCalled()
  expect(riding.onAim).not.toHaveBeenCalled()
})

test('the row being withdrawn mid-drag on the cloth settles it on the chosen box', async () => {
  const finger = grabCloth(1200)
  finger.move({ x: 1160, y: 0 })
  expect(track.at()).toBeGreaterThan(0)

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
  finger.move({ x: 1170, y: 0 })

  offered.value = rowOn(track, 250)
  arrangement.value = boxes(NAMES, offered.value)
  await nextTick()
  finishMoves()
  expect(track.selected_stop.value).toBe(0)
  finger.move({ x: 1000, y: 0 })

  expect(track.selected_stop.value).toBe(1)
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

  grab('book').move({ x: 330, y: 0 })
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

  expect(stage.pose_of('box').x).toBeLessThan(rowLook(0).x)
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
  ['a hard one breaks free', 130, 2]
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

test('one notch of a mouse wheel moves one box along', () => {
  useFakeRest()

  scroll(100)
  finishMoves()

  expect(track.selected_stop.value).toBe(1)
  expect(stage.pose_of('book')).toEqual(rowLook(0))
})

test('a scroll held still keeps the box leaning for 0.6 seconds, then it goes back', () => {
  useFakeRest()
  scroll(40)

  vi.advanceTimersByTime(599)
  finishMoves()
  expect(stage.pose_of('box').x).toBeLessThan(rowLook(0).x)

  vi.advanceTimersByTime(1)
  finishMoves()
  expect(stage.pose_of('box')).toEqual(rowLook(0))
})

test('a press mid-slide stops the row in the next slot on its way', () => {
  track.settleOn(2)
  for (const move of moves()) move.progress(0.1)
  expect(track.at()).toBeLessThan(1)

  const finger = grabCloth(1200)
  finishMoves()
  finger.up()
  finishMoves()

  expect(track.at()).toBe(1)
  expect(onTap).not.toHaveBeenCalled()
})

describe('with a track up and down as well', () => {
  const SPAN = 400

  let down, locked

  beforeEach(async () => {
    const options = { stops: () => ['table', 'box'], grip: inSlots(FEEL) }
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

    expect(down.at()).toBeGreaterThan(0)
    expect(stage.pose_of('cup')).toEqual({ ...rowLook(2), y: 200 - SPAN * down.at() })
    expect(stage.pose_of('icon')).toEqual(HOME)
  })

  test('a drag keeps to the way it started, whichever way it goes next', () => {
    const up = dragFrom(stage.root.element, 1, -4)
    up.move({ x: 20, y: 400 })
    expect(track.at()).toBe(0)
    expect(down.at()).toBeGreaterThan(0)
    up.cancel()
    finishMoves()

    dragFrom(stage.root.element, -4, 1).move({ x: 140, y: 200 })
    expect(track.at()).toBeGreaterThan(0)
    expect(down.at()).toBe(0)
  })

  test('a drag along a locked axis moves nothing', () => {
    locked = 'x'

    const finger = dragFrom(stage.object('box'), -80, 0)
    finger.move({ x: 60, y: 300 })
    finger.up()

    expect([track.at(), down.at()]).toEqual([0, 0])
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
    expect(down.at()).toBeGreaterThan(0)
    vi.advanceTimersByTime(600)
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

describe('on a track that moves freely', () => {
  beforeEach(() => {
    stage.unmount()
    layRow(freely())
  })

  function clearRow() {
    arrangement.value = []
    offered.value = null
  }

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

  test('drawing the stage again mid-drag keeps hold of the row', async () => {
    const finger = grab('book')
    finger.move({ x: 300, y: 0 })

    arrangement.value = boxes()
    await nextTick()
    finishMoves()
    finger.move({ x: 230, y: 0 })

    expect(gripAt('book', 230)).toBeCloseTo(GRIP, 1)
  })

  test('a drag on the cloth moves the nearest box by the same distance, and can flick the row', () => {
    const finger = grabCloth(1200)

    finger.move({ x: 1140, y: 0 })
    expect(stage.pose_of('cup').x).toBeCloseTo(rowLook(2).x - 60)

    vi.advanceTimersByTime(200)
    finger.move({ x: 1080, y: 0 })
    finger.up()
    expect(track.selected_stop.value).toBeGreaterThan(0)
  })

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

  test('a big first scroll, a wheel notch included, pulls the row by its distance', () => {
    useFakeRest()

    scroll(100)

    expect(stage.pose_of('box').x).toBeCloseTo(rowLook(0).x - 100)
    expect(track.selected_stop.value).toBe(0)
  })

  test('a press catches it where it is, and a tap lets it carry on', () => {
    track.settleOn(1)
    for (const move of moves()) move.progress(0.3)
    const midway = track.at()

    const finger = grabCloth(1200)
    finishMoves()
    expect(track.at()).toBe(midway)

    finger.up()
    finishMoves()
    expect(track.at()).toBe(1)
  })
})

describe('on a row shrunk to clear an obstacle', () => {
  const CORNER = { left: 300, bottom: 150, down: 0, seconds: 0 }

  function layAgain(grip, obstacle) {
    stage.unmount()
    layRow(grip, obstacle)
  }

  function dragCloth(distance) {
    const finger = grabCloth(1200)
    finger.move({ x: 1200 - distance, y: 0 })
    vi.advanceTimersByTime(200)
    finger.up()
  }

  test('the gripped point stays under the pointer', () => {
    layAgain(freely(), CORNER)
    expect(stage.pose_of('box').scale).toBeLessThan(0.8)
    const finger = grab('book')

    for (const x of [300, 270, 240, 210]) {
      finger.move({ x, y: 0 })
      expect(gripAt('book', x)).toBeCloseTo(GRIP, 1)
    }

    expect(track.at()).toBeGreaterThan(0.5)
  })

  test.each([
    ['cloth drag', () => dragCloth(120), 1],
    ['trackpad swipe', () => swipeTrackpad(20), 1],
    ['hard trackpad swipe', () => swipeTrackpad(130), 2]
  ])('a %s selects the same box as on a row at full size', (_, pull, stop) => {
    useFakeRest()

    for (const obstacle of [NO_OBSTACLE, CORNER]) {
      layAgain(inSlots(FEEL), obstacle)
      pull()
      finishMoves()

      expect(track.selected_stop.value).toBe(stop)
    }
  })
})

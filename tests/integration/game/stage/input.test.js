import { describe, test, expect, beforeAll, beforeEach, afterEach, vi } from 'vite-plus/test'
import { h } from 'vue'
import { _resetGestureState } from '@/composables/ui/gestures'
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

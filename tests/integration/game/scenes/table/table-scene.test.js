import { describe, test, expect, beforeAll, beforeEach, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import { nextTick, shallowRef } from 'vue'
import { _resetGestureState } from '@/composables/ui/gestures'
import { LID_RISE } from '@/game/components/box/size'
import { useTableScene } from '@/game/scenes/table/table-scene'
import { emitSfx } from '@/sfx/bus'
import { registerMotionEases } from '@/utils/motion/eases'
import { motionStoreStub } from '@tests/fixtures/motion'
import { pointerDown } from '@tests/helpers/pointer'
import { firstArgs } from '@tests/helpers/spies'
import { moves } from '@tests/helpers/unfinished-moves'
import { Box } from '@tests/support/game/components/box/box'
import { GameStage } from '@tests/support/game/stage/stage'

const motion = vi.hoisted(() => ({ prefers_reduced_motion: false }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub(motion) }))

const NAMES = ['Chinese', 'Biology', 'Guitar']
const BOXES = NAMES.map((name) => ({ id: name.toLowerCase(), name, wood: 'honey' }))
const NEW_BOX = { id: 'new', name: 'New', wood: 'honey' }
const DESKTOP = { width: 1440, height: 900, sidebar: 0, cutout: 0 }
const CENTRE = 720
const FRAMES = 60

let stage, scene, boxes, space, goTo

function boxOf(name) {
  return new Box(stage.objects.find((object) => object.text() === name))
}

function lookOf(name) {
  const { x, scale } = stage.pose_of(name)

  return { x, scale, lid: boxOf(name).lid_rise }
}

function row() {
  return NAMES.map(lookOf)
}

async function finishMoves() {
  while (moves().length > 0) {
    for (const move of moves()) move.progress(1)
    await nextTick()
  }
}

async function playThroughMoves() {
  for (let frame = 1; frame <= FRAMES; frame++) {
    for (const move of moves()) move.progress(frame / FRAMES)
    await nextTick()
  }

  await finishMoves()
}

function expectRestingOn(name) {
  expect(moves()).toEqual([])
  expect(row().map(({ lid }) => lid)).toEqual(NAMES.map(() => LID_RISE.shut))
  expect(lookOf(name)).toEqual({ x: CENTRE, scale: 1, lid: LID_RISE.shut })
}

async function expectSettlesOn(name) {
  await finishMoves()
  expectRestingOn(name)
}

function grab(name) {
  vi.advanceTimersByTime(1)

  return pointerDown(stage.object(name), { x: lookOf(name).x, y: 0 })
}

function grabCloth(x) {
  vi.advanceTimersByTime(1)

  return pointerDown(stage.root.element, { x, y: 0 })
}

function dragTo(name, x, { rests_for = 0, takes = 50 } = {}) {
  const pointer = grab(name)
  vi.advanceTimersByTime(takes)
  pointer.move({ x, y: 0 })
  vi.advanceTimersByTime(rests_for)

  return pointer
}

async function swipeTo(name) {
  scene.row.value.x.settleOn(NAMES.indexOf(name))
  await nextTick()
}

async function tap(name) {
  grab(name).up()
  await nextTick()
}

function layTable(starts_on) {
  const opens_at = { at: 'table', box_id: starts_on }
  const laid = GameStage.mount_scene(() => useTableScene({ boxes, space, opens_at, goTo }))

  stage = laid.stage
  scene = laid.scene
}

beforeAll(registerMotionEases)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  motion.prefers_reduced_motion = false
  emitSfx.mockClear()
  boxes = shallowRef(BOXES)
  space = shallowRef(DESKTOP)
  goTo = vi.fn()
  layTable()
})

afterEach(() => {
  stage.unmount()
  gsap.globalTimeline.clear()
  _resetGestureState()
  vi.useRealTimers()
})

describe('table scene', () => {
  test('opens settled on the first box, and a tap on it opens it, with one sound', async () => {
    expectRestingOn('Chinese')
    expect(emitSfx).not.toHaveBeenCalled()

    await tap('Chinese')

    expect(scene.place.value).toEqual({ at: 'box', box_id: 'chinese' })
    expect(firstArgs(emitSfx)).toEqual(['box.open'])
  })

  test('a tap on another box slides it to the centre, then opens it', async () => {
    await tap('Guitar')
    expect(scene.place.value).toEqual({ at: 'table', box_id: 'guitar' })

    await finishMoves()

    expect(scene.place.value).toEqual({ at: 'box', box_id: 'guitar' })
    expect(firstArgs(emitSfx)).toEqual(['box.pass', 'box.open'])
  })

  test('a tapped box caught on its way stays on the table', async () => {
    await tap('Guitar')
    for (const move of moves()) move.progress(0.1)

    grabCloth(CENTRE)
    await finishMoves()

    expect(scene.place.value.at).toBe('table')
  })

  test('starting on a box, opens settled there in silence', () => {
    stage.unmount()
    layTable('biology')

    expectRestingOn('Biology')
    expect(emitSfx).not.toHaveBeenCalled()
  })

  test('every lid stays shut as the row moves, and a box says when it is off the centre', async () => {
    const isOffCentre = () => scene.arrangement.value.map(({ props }) => props.is_off_centre)

    await swipeTo('Guitar')
    expect(isOffCentre()).toEqual([false, false, true])

    await finishMoves()
    expect(isOffCentre()).toEqual([false, false, false])
    expectRestingOn('Guitar')
  })

  test('dragged a long way and held, rests with a box in the centre slot', async () => {
    dragTo('Chinese', CENTRE - 130)
    await finishMoves()

    expect(Math.abs(lookOf('Biology').x - CENTRE)).toBeLessThan(30)
    expect(scene.place.value).toEqual({ at: 'table', box_id: 'biology' })
  })

  test.each([
    ['a normal swipe moves one box along', 50, 'Biology'],
    ['a hard flick carries the row past a box', 20, 'Guitar']
  ])('%s, with one tick', async (_, takes, name) => {
    dragTo('Chinese', CENTRE - 100, { takes }).up()

    await expectSettlesOn(name)
    expect(firstArgs(emitSfx)).toEqual(['box.pass'])
  })

  test.each([
    ['a normal swipe', 50, 'biology'],
    ['a hard flick', 20, 'guitar']
  ])(
    '%s names the box it lands on as it is let go, still on the table',
    async (_, takes, box_id) => {
      dragTo('Chinese', CENTRE - 100, { takes }).up()
      expect(moves()).not.toEqual([])
      expect(scene.place.value).toEqual({ at: 'table', box_id })

      await finishMoves()

      expect(scene.place.value).toEqual({ at: 'table', box_id })
      expect(goTo).not.toHaveBeenCalled()
    }
  )

  test('a hard flick past a box plays one tick for each box as it crosses the centre', async () => {
    dragTo('Chinese', CENTRE - 100, { takes: 20 }).up()

    await playThroughMoves()

    expectRestingOn('Guitar')
    expect(firstArgs(emitSfx)).toEqual(['box.pass', 'box.pass'])
  })

  test.each([
    ['a short way', 'Chinese', -60],
    ['past the first box', 'Chinese', 400],
    ['past the last box', 'Guitar', -400]
  ])('dragged %s and let go, returns in silence', async (_, name, by) => {
    stage.unmount()
    layTable(name.toLowerCase())

    const pointer = dragTo(name, CENTRE + by, { rests_for: 200 })
    expect(Math.abs(lookOf(name).x - CENTRE)).toBeLessThan(80)
    pointer.up()

    await expectSettlesOn(name)
    expect(emitSfx).not.toHaveBeenCalled()
  })

  test('a cloth drag from the far right pulls the last box, which gives only a little', () => {
    stage.unmount()
    layTable('guitar')

    grabCloth(1400).move({ x: 1460, y: 0 })

    expect(lookOf('Guitar').x).toBeGreaterThan(CENTRE)
    expect(lookOf('Guitar').x).toBeLessThan(CENTRE + 30)
  })

  test.each([
    ['a box', () => grab('Biology')],
    ['the cloth', () => grabCloth(1400)]
  ])('a press on %s catches the moving row in the next slot on its way', async (_, pressRow) => {
    await swipeTo('Guitar')
    for (const move of moves()) move.progress(0.05)
    expect(lookOf('Biology').x).toBeGreaterThan(CENTRE)

    pressRow()
    await finishMoves()

    expectRestingOn('Biology')
  })

  test('a new screen size moves the row there, still on the same box', async () => {
    await swipeTo('Biology')
    await finishMoves()
    const before = row()

    space.value = { ...DESKTOP, width: 1600 }
    await nextTick()
    expect(row()).toEqual(before)

    await finishMoves()
    expect(lookOf('Biology')).toEqual({ x: 800, scale: 1, lid: LID_RISE.shut })
  })

  test('with reduced motion, the row settles at once', async () => {
    motion.prefers_reduced_motion = true
    stage.unmount()
    layTable()

    await swipeTo('Biology')
    expectRestingOn('Biology')

    dragTo('Biology', CENTRE + 200, { rests_for: 200 }).up()
    await nextTick()
    expectRestingOn('Chinese')
  })

  test('Study opens the box the row is settling on, before it rests', async () => {
    await swipeTo('Biology')
    expect(moves()).not.toEqual([])

    expect(scene.action.value).toMatchObject({ label: 'Study', spot: { x: CENTRE, y: 839.5 } })
    scene.action.value.onPress()

    expect(goTo).toHaveBeenCalledWith({ at: 'session', box_id: 'biology' })
  })

  test('selects the first box when the selected one goes, and offers no Study or row with none', async () => {
    await swipeTo('Biology')

    boxes.value = BOXES.filter(({ id }) => id !== 'biology')
    scene.action.value.onPress()
    expect(goTo).toHaveBeenCalledWith({ at: 'session', box_id: 'chinese' })
    expect(scene.row.value).not.toBeNull()

    boxes.value = []
    expect(scene.action.value).toBeNull()
    expect(scene.row.value).toBeNull()
  })

  test.each([
    ['one is added before it', [NEW_BOX, ...BOXES]],
    ['the first is removed', BOXES.slice(1)],
    ['the row is reversed', [...BOXES].reverse()]
  ])('the selected box stays selected and centred, in silence, when %s', async (_, next) => {
    await swipeTo('Biology')
    await finishMoves()
    emitSfx.mockClear()

    boxes.value = next
    await nextTick()
    expect(lookOf('Biology')).toEqual({ x: CENTRE, scale: 1, lid: LID_RISE.shut })

    await finishMoves()
    expect(lookOf('Biology')).toEqual({ x: CENTRE, scale: 1, lid: LID_RISE.shut })
    expect(emitSfx).not.toHaveBeenCalled()
  })

  test('a cleared table comes back with its first box selected', async () => {
    await swipeTo('Biology')

    boxes.value = []
    await nextTick()
    boxes.value = BOXES
    await nextTick()

    await expectSettlesOn('Chinese')
  })

  test('on an untouched table, the first box stays selected when one is added before it', async () => {
    boxes.value = [NEW_BOX, ...BOXES]
    await nextTick()

    await expectSettlesOn('Chinese')
    expect(emitSfx).not.toHaveBeenCalled()
  })

  test('the row ends on the first box when the selected one is removed mid-settle', async () => {
    await swipeTo('Guitar')
    for (const move of moves()) move.progress(0.3)

    boxes.value = BOXES.slice(0, 2)
    await nextTick()
    await finishMoves()

    expect(lookOf('Chinese')).toEqual({ x: CENTRE, scale: 1, lid: LID_RISE.shut })
  })
})

import { describe, test, expect, beforeAll, beforeEach, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import { h, nextTick, shallowRef } from 'vue'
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

function expectRestingOn(name) {
  expect(moves()).toEqual([])
  expect(NAMES.filter((each) => boxOf(each).lid_rise === LID_RISE.ajar)).toEqual([name])
  expect(lookOf(name)).toEqual({ x: CENTRE, scale: 1, lid: LID_RISE.ajar })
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

async function tap(name) {
  grab(name).up()
  await nextTick()
}

function layTable(starts_on) {
  const Table = {
    setup() {
      scene = useTableScene({ boxes, starts_on, space, goTo })

      return () =>
        h(GameStage.component, { arrangement: scene.arrangement.value, row: scene.row.value })
    }
  }

  stage = GameStage.mount_within(Table, { attachTo: document.body })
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

    expect(goTo.mock.calls).toEqual([[{ at: 'box', box_id: 'chinese' }]])
    expect(firstArgs(emitSfx)).toEqual(['ui.select'])
  })

  test('a tap on the selected box while it is far from the centre only settles it', async () => {
    await tap('Guitar')
    await tap('Guitar')

    await expectSettlesOn('Guitar')
    expect(goTo).not.toHaveBeenCalled()
    expect(firstArgs(emitSfx)).toEqual(['ui.select'])
  })

  test('starting on a box, opens settled there in silence', () => {
    stage.unmount()
    layTable('biology')

    expectRestingOn('Biology')
    expect(emitSfx).not.toHaveBeenCalled()
  })

  test('a tap brings even the last box to the centre, opening its lid once nearly there', async () => {
    const isOffCentre = () => scene.arrangement.value.map(({ props }) => props.is_off_centre)

    await tap('Guitar')
    const row_move = moves().find((move) => 'from_selected' in move.vars)
    row_move.progress(0.4)
    expect(isOffCentre()).toEqual([false, false, true])

    row_move.progress(0.7)
    await nextTick()
    expect(isOffCentre()).toEqual([false, false, false])
    expect(lookOf('Guitar').lid).toBe(0)

    await expectSettlesOn('Guitar')
    expect(firstArgs(emitSfx)).toEqual(['ui.select'])
  })

  test('held half-way between two boxes, holds both half-grown with their lids shut', async () => {
    dragTo('Biology', CENTRE + 119.5)
    await nextTick()
    await finishMoves()

    const [chinese, biology] = row()
    expect(biology.x).toBeCloseTo(CENTRE + 119.5)
    expect(chinese.x).toBeCloseTo(CENTRE - 119.5)
    expect(chinese.scale).toBeCloseTo(biology.scale)
    expect(biology.scale).toBeCloseTo((1 + 168 / 230) / 2)
    expect([chinese.lid, biology.lid]).toEqual([0, 0])
  })

  test.each([
    ['a normal swipe moves one box along', 50, 'Biology'],
    ['a hard flick carries the row past a box', 20, 'Guitar']
  ])('%s, with one sound', async (_, takes, name) => {
    dragTo('Chinese', CENTRE - 100, { takes }).up()

    await expectSettlesOn(name)
    expect(firstArgs(emitSfx)).toEqual(['ui.select'])
  })

  test.each([
    ['a short way', 'Chinese', -60],
    ['past the first box', 'Chinese', 400],
    ['past the last box', 'Guitar', -400]
  ])('dragged %s and let go, returns in silence', async (_, name, by) => {
    await tap(name)
    await finishMoves()
    emitSfx.mockClear()

    const pointer = dragTo(name, CENTRE + by, { rests_for: 200 })
    expect(Math.abs(lookOf(name).x - CENTRE)).toBeLessThan(120)
    pointer.up()

    await expectSettlesOn(name)
    expect(emitSfx).not.toHaveBeenCalled()
  })

  test('settled on the last box, a cloth drag from the far right moves it with the finger', async () => {
    await tap('Guitar')
    await finishMoves()

    grabCloth(1400).move({ x: 1460, y: 0 })

    expect(lookOf('Guitar').x).toBeCloseTo(CENTRE + 60)
  })

  test.each([
    ['a box', () => grab('Biology')],
    ['the cloth', () => grabCloth(1400)]
  ])('a press on %s catches the moving row where it is', async (_, pressRow) => {
    await tap('Guitar')
    for (const move of moves()) move.progress(0.3)
    const midway = NAMES.map(stage.pose_of, stage)

    pressRow()
    await finishMoves()

    expect(NAMES.map(stage.pose_of, stage)).toEqual(midway)
    expect(midway[2].x).toBeGreaterThan(CENTRE)
  })

  test('a new screen size moves the row there, still on the same box', async () => {
    await tap('Biology')
    await finishMoves()
    const before = row()

    space.value = { ...DESKTOP, width: 1600 }
    await nextTick()
    expect(row()).toEqual(before)

    await finishMoves()
    expect(lookOf('Biology')).toEqual({ x: 800, scale: 1, lid: LID_RISE.ajar })
  })

  test('with reduced motion, a tap or letting go settles at once', async () => {
    motion.prefers_reduced_motion = true
    stage.unmount()
    layTable()

    await tap('Biology')
    expectRestingOn('Biology')

    dragTo('Biology', CENTRE + 200, { rests_for: 200 }).up()
    await nextTick()
    expectRestingOn('Chinese')
  })

  test('Study opens the box the row is settling on, before it rests', async () => {
    await tap('Biology')
    expect(moves()).not.toEqual([])

    expect(scene.action.value).toMatchObject({ label: 'Study', spot: { x: CENTRE, y: 839.5 } })
    scene.action.value.onPress()

    expect(goTo).toHaveBeenCalledWith({ at: 'session', box_id: 'biology' })
  })

  test('selects the first box when the selected one goes, and offers no Study or row with none', async () => {
    await tap('Biology')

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
    await tap('Biology')
    await finishMoves()
    emitSfx.mockClear()

    boxes.value = next
    await nextTick()
    expect(lookOf('Biology')).toEqual({ x: CENTRE, scale: 1, lid: LID_RISE.ajar })

    await finishMoves()
    expect(lookOf('Biology')).toEqual({ x: CENTRE, scale: 1, lid: LID_RISE.ajar })
    expect(emitSfx).not.toHaveBeenCalled()
  })

  test('a cleared table comes back with its first box selected', async () => {
    await tap('Biology')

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
    await tap('Guitar')
    for (const move of moves()) move.progress(0.3)

    boxes.value = BOXES.slice(0, 2)
    await nextTick()
    await finishMoves()

    expect(lookOf('Chinese')).toEqual({ x: CENTRE, scale: 1, lid: LID_RISE.ajar })
  })
})

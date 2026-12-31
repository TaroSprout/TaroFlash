import { describe, test, expect, beforeAll, beforeEach, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import { nextTick, shallowRef } from 'vue'
import { _resetGestureState } from '@/composables/ui/gestures'
import { LID_RISE } from '@/game/components/box/size'
import { useBoxScene } from '@/game/scenes/box/box-scene'
import { useTableScene } from '@/game/scenes/table/table-scene'
import { useGame } from '@/game/use-game'
import { emitSfx } from '@/sfx/bus'
import { registerMotionEases } from '@/utils/motion/eases'
import { motionStoreStub } from '@tests/fixtures/motion'
import { pointerDown } from '@tests/helpers/pointer'
import { firstArgs } from '@tests/helpers/spies'
import { moves } from '@tests/helpers/unfinished-moves'
import { Box } from '@tests/support/game/components/box/box'
import { BoxesIcon } from '@tests/support/game/components/boxes-icon/boxes-icon'
import { GameStage } from '@tests/support/game/stage/stage'

const motion = vi.hoisted(() => ({ prefers_reduced_motion: false }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub(motion) }))

const NAMES = ['Chinese', 'Biology', 'Guitar']
const BOXES = NAMES.map((name) => ({
  id: name.toLowerCase(),
  name,
  wood: 'honey',
  groups: [{ name: 'Cells' }, { name: 'Plants' }],
  loose: name !== 'Guitar'
}))
const SPACE = { width: 1440, height: 900, sidebar: 0, cutout: 0 }
const CENTRE = { x: 720, y: 450 }
const ICON = { x: 54, y: 42.6977, scale: 0.6977 }

let stage, game

function objectOf(name) {
  return stage.holding(Box).find((object) => new Box(object).lid.name.text() === name)
}

function boxOf(name) {
  return new Box(objectOf(name))
}

function icon() {
  return stage.holding(BoxesIcon)[0]
}

function row() {
  return NAMES.map((name) => ({
    ...stage.pose_of(objectOf(name)),
    lid: boxOf(name).lid_rise,
    dividers: boxOf(name).dividers.length
  }))
}

async function tap(object) {
  pointerDown(object.element).up()
  await nextTick()
}

async function finishMoves() {
  while (moves().length > 0) {
    for (const move of moves()) move.progress(1)
    await nextTick()
  }
}

function openScene(place, goTo) {
  const boxes = shallowRef(BOXES)
  const space = shallowRef(SPACE)

  if (place.at === 'table') return useTableScene({ boxes, starts_on: place.box_id, space, goTo })
  if (place.at === 'box') return useBoxScene({ boxes, box_id: place.box_id, space, goTo })

  return null
}

function layGame() {
  const laid = GameStage.mount_scene(() => useGame({ at: 'table', box_id: 'biology' }, openScene))

  stage = laid.stage
  game = laid.scene
}

function expectOpened(name) {
  expect(stage.pose_of(objectOf(name))).toMatchObject(CENTRE)
  expect(boxOf(name).lid_rise).toBe(LID_RISE.up)

  for (const other of NAMES.filter((each) => each !== name)) {
    expect(stage.pose_of(objectOf(other)).y).toBe(CENTRE.y - SPACE.height)
    expect(boxOf(other).lid_rise).toBe(LID_RISE.shut)
  }
}

beforeAll(registerMotionEases)

beforeEach(() => {
  motion.prefers_reduced_motion = false
  emitSfx.mockClear()
  layGame()
})

afterEach(() => {
  stage.unmount()
  gsap.globalTimeline.clear()
  _resetGestureState()
})

describe('box scene', () => {
  test('a tap on the settled box opens it in the centre as the others leave off the top', async () => {
    const before = row()

    await tap(objectOf('Biology'))

    const at_first = row()
    expect(at_first.map(({ x, y }) => [x, y])).toEqual(before.map(({ x, y }) => [x, y]))
    expect(before.map(({ dividers }) => dividers)).toEqual([3, 3, 2])
    expect(at_first.map(({ dividers }) => dividers)).toEqual([3, 3, 2])
    expect(boxOf('Biology').divider_names.map((name) => name.text())).toEqual(['Cells', 'Plants'])
    expect(stage.pose_of(icon())).toMatchObject(ICON)
    expect(stage.moves_of(icon())).toEqual([])

    await finishMoves()
    expectOpened('Biology')
    expect(firstArgs(emitSfx)).toEqual(['ui.select'])
  })

  test('the ornament leads back to the row, settled on the same box, in silence', async () => {
    const before = row()
    await tap(objectOf('Biology'))
    await finishMoves()
    emitSfx.mockClear()

    await tap(icon())
    expect(icon()).toBeUndefined()
    expect(moves()).not.toHaveLength(0)

    await finishMoves()
    expect(row()).toEqual(before)
    expect(game.place.value).toEqual({ at: 'table', box_id: 'biology' })
    expect(emitSfx).not.toHaveBeenCalled()
  })

  test('an opened box stands only its own dividers and offers Study; one that is gone, only the way back', async () => {
    game.goTo({ at: 'box', box_id: 'guitar' })
    await nextTick()
    expect(boxOf('Guitar').dividers).toHaveLength(2)
    expect(game.action.value).toMatchObject({ label: 'Study', spot: { x: 720, y: 839.5 } })

    game.action.value.onPress()
    expect(game.place.value).toEqual({ at: 'session', box_id: 'guitar' })

    game.goTo({ at: 'box', box_id: 'gone' })
    await nextTick()
    expect(game.action.value).toBeNull()
    expect(icon()).toBeDefined()
  })

  test('with reduced motion, opens and goes back at once', async () => {
    motion.prefers_reduced_motion = true
    stage.unmount()
    layGame()
    const before = row()

    await tap(objectOf('Biology'))
    expect(moves()).toHaveLength(0)
    expectOpened('Biology')

    await tap(icon())
    expect(moves()).toHaveLength(0)
    expect(row()).toEqual(before)
  })
})

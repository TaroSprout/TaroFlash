import { describe, test, expect, beforeAll, beforeEach, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import { h, nextTick, shallowRef } from 'vue'
import { _resetGestureState } from '@/composables/ui/gestures'
import { useTableScene } from '@/game/scenes/table/table-scene'
import { emitSfx } from '@/sfx/bus'
import { registerMotionEases } from '@/utils/motion/eases'
import { motionStoreStub } from '@tests/fixtures/motion'
import { dragBy, pointerDown } from '@tests/helpers/pointer'
import { firstArgs } from '@tests/helpers/spies'
import { Box } from '@tests/support/game/components/box/box'
import { GameStage } from '@tests/support/game/stage/stage'

const motion = vi.hoisted(() => ({ prefers_reduced_motion: false }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub(motion) }))

const NAMES = ['Chinese', 'Biology', 'Guitar']
const BOXES = NAMES.map((name) => ({ id: name.toLowerCase(), name, wood: 'honey' }))
const DESKTOP = { width: 1440, height: 900, sidebar: 0, cutout: 0 }
const CENTRE = 720

let stage, scene, boxes, space, goTo

function boxOf(name) {
  return new Box(stage.objects.find((object) => object.text() === name))
}

function selected() {
  return NAMES.filter((name) => boxOf(name).lid_openness === 1)
}

function advanceTo(progress) {
  const moves = NAMES.flatMap((name) => [...stage.moves_of(name), ...boxOf(name).lid_slides])

  for (const move of moves) move.progress(progress)
}

function snapshot() {
  return NAMES.map((name) => [stage.pose_of(name), boxOf(name).lid_openness])
}

function expectSelected(name) {
  expect(selected()).toEqual([name])
  expect(stage.pose_of(name).x).toBe(CENTRE)
  expect(stage.order.at(-1)).toBe(name)
}

function expectSettledOn(name) {
  advanceTo(1)
  expectSelected(name)
}

async function tap(name) {
  pointerDown(stage.object(name)).up()
  await nextTick()
}

async function swipe(name, by) {
  dragBy(stage.object(name), { x: 0, y: 0, ...by }).up()
  await nextTick()
}

function layTable() {
  const Table = {
    setup() {
      scene = useTableScene({ boxes, space, goTo })

      return () => h(GameStage.component, { arrangement: scene.arrangement.value })
    }
  }

  stage = GameStage.mount_within(Table, { attachTo: document.body })
}

beforeAll(registerMotionEases)

beforeEach(() => {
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
})

describe('table scene', () => {
  test('opens settled on the first box, and a tap on it does nothing', async () => {
    expectSelected('Chinese')

    await tap('Chinese')

    expectSelected('Chinese')
    expect(NAMES.flatMap((name) => stage.moves_of(name))).toEqual([])
    expect(emitSfx).not.toHaveBeenCalled()
  })

  test('a tap selects a box, with its sound, and brings even the last to the centre', async () => {
    await tap('Guitar')

    expectSettledOn('Guitar')
    expect(firstArgs(emitSfx)).toEqual(['ui.select'])
  })

  test('a swipe on any box moves one along from the selected box', async () => {
    await swipe('Guitar', { x: -80 })
    expectSettledOn('Biology')

    await swipe('Guitar', { x: 80 })
    expectSettledOn('Chinese')
  })

  test.each([
    ['right at the first box', 'Chinese', { x: 80 }],
    ['left at the last box', 'Guitar', { x: -80 }],
    ['down', 'Biology', { y: 80 }]
  ])('a swipe %s goes back, in silence', async (_, name, by) => {
    await tap(name)
    advanceTo(1)
    emitSfx.mockClear()
    const resting = stage.pose_of(name)

    await swipe(name, by)

    expectSettledOn(name)
    expect(stage.pose_of(name)).toEqual(resting)
    expect(emitSfx).not.toHaveBeenCalled()
  })

  test('selecting another mid-move carries on from where everything is', async () => {
    await tap('Biology')
    advanceTo(0.5)
    const midway = snapshot()

    await tap('Guitar')

    expect(selected()).toEqual([])
    expect(snapshot()).toEqual(midway)
    expectSettledOn('Guitar')
  })

  test('with reduced motion, everything changes at once', async () => {
    motion.prefers_reduced_motion = true
    stage.unmount()
    layTable()

    await tap('Biology')

    expectSelected('Biology')
    expect(NAMES.flatMap((name) => stage.moves_of(name))).toEqual([])
  })

  test('Study opens the selected box’s session', async () => {
    await tap('Biology')

    expect(scene.action.value).toMatchObject({ label: 'Study', spot: { x: CENTRE, y: 839.5 } })
    scene.action.value.onPress()

    expect(goTo).toHaveBeenCalledWith({ at: 'session', box_id: 'biology' })
  })

  test('selects the first box when the selected one goes, and offers no Study with none', async () => {
    await tap('Biology')

    boxes.value = BOXES.filter(({ id }) => id !== 'biology')
    expect(scene.arrangement.value.map(({ props }) => props.look)).toEqual(['selected', 'closed'])

    boxes.value = []
    expect(scene.action.value).toBeNull()
  })
})

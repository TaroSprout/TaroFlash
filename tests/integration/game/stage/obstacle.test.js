import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vite-plus/test'
import { effectScope, h, nextTick, shallowRef } from 'vue'
import { inSlots, NO_OBSTACLE, useTrack } from '@/game/stage'
import { registerMotionEases } from '@/utils/motion/eases'
import { motionStoreStub } from '@tests/fixtures/motion'
import { moves } from '@tests/helpers/unfinished-moves'
import { Label, objectAt } from '@tests/support/game/stage/labelled-object'
import { clearsCorner, reachOf } from '@tests/support/game/stage/reach'
import { GameStage } from '@tests/support/game/stage/stage'

const motion = vi.hoisted(() => ({ prefers_reduced_motion: false }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub(motion) }))

const NAMES = ['left', 'middle', 'right']
const FEEL = { hold: 0.5, give: 0.12, snap: 22, lag: 0 }
const CORNER = { left: 260, bottom: 150, seconds: 0.4 }
const FITTING = reachOf(100, 200)
const TOO_TALL = reachOf(100, 400)

let scope, stage, shown, track, arrangement

function rowOf({ parts = FITTING, middle = 200 } = {}) {
  return {
    x: track,
    lookAt: (stop, { x }) => ({ x: middle + 120 * (stop - x), y: 300, tilt: 0, scale: 1 }),
    reachAt: () => parts
  }
}

function riding(row) {
  return NAMES.map((id, stop) => ({
    id,
    component: Label,
    props: { name: id },
    depth: 0,
    ride: { row, stop }
  }))
}

function poses() {
  return NAMES.map((name) => stage.pose_of(name))
}

function expectClear(parts, down) {
  const slid_corner = { left: CORNER.left, bottom: CORNER.bottom + down }

  for (const pose of poses()) expect(clearsCorner(slid_corner, pose, parts)).toBe(true)
}

function heights() {
  return poses().map(({ y }) => y)
}

function slideShown() {
  return stage.root.element.style.getPropertyValue('--obstacle-slide')
}

function show(props) {
  shown.value = { ...shown.value, ...props }

  return nextTick()
}

function meet(obstacle) {
  return show({ obstacle: { ...CORNER, ...obstacle } })
}

function mountRow(obstacle) {
  shown = shallowRef({ arrangement, obstacle })
  stage = GameStage.mount_within(() => h(GameStage.component, shown.value))
}

beforeAll(registerMotionEases)

beforeEach(() => {
  motion.prefers_reduced_motion = false

  scope = effectScope()
  track = scope.run(() =>
    useTrack({ stops: () => NAMES, starts_on: 'middle', grip: inSlots(FEEL) })
  )

  arrangement = [...riding(rowOf()), objectAt('resting', { x: 320, y: 100 })]
})

afterEach(() => {
  stage.unmount()
  scope.stop()
  for (const move of moves()) move.kill()
})

describe('an obstacle in the corner', () => {
  test('moves nothing while it is at rest', () => {
    mountRow({ ...CORNER, down: 0 })

    expect(heights()).toEqual([300, 300, 300])
  })

  test('has the row already clear of it when the stage opens', () => {
    mountRow({ ...CORNER, down: 90 })

    expect(slideShown()).toBe('90px')
    expect(heights()).toEqual([340, 300, 340])
  })

  test('moves the row in step as it slides, over its own time, and back', async () => {
    mountRow({ ...CORNER, down: 0 })
    await meet({ down: 90 })
    const [sliding] = moves()

    expect(heights()).toEqual([300, 300, 300])
    expect(sliding.duration()).toBe(0.4)

    sliding.progress(0.5)
    const slid = parseFloat(slideShown())
    expect(slid).toBeGreaterThan(50)
    expect(slid).toBeLessThan(90)
    expect(heights()[2]).toBeCloseTo(300 + slid - 50)

    sliding.progress(1)
    expect(heights()).toEqual([340, 300, 340])

    await meet({ down: 0 })
    moves()[0].progress(1)
    expect(heights()).toEqual([300, 300, 300])
  })

  test('leaves what rides no track alone', () => {
    mountRow({ ...CORNER, down: 90 })

    expect(stage.pose_of('resting').y).toBe(100)
  })

  test('with reduced motion, moves the row at once', async () => {
    motion.prefers_reduced_motion = true
    mountRow({ ...CORNER, down: 0 })
    await meet({ down: 90 })

    expect(moves()).toEqual([])
    expect(heights()).toEqual([340, 300, 340])
  })

  test('moves the row at once when its corner moves with the screen', async () => {
    mountRow({ ...CORNER, down: 0 })
    await meet({ left: 259, down: 90 })

    expect(moves()).toEqual([])
    expect(heights()).toEqual([340, 300, 340])
  })

  test('puts the row back when it goes', async () => {
    mountRow({ ...CORNER, down: 90 })
    await meet(NO_OBSTACLE)

    expect(heights()).toEqual([300, 300, 300])
  })

  test('hands the line over as another is selected', () => {
    mountRow({ ...CORNER, down: 90 })
    track.settleOn(0)
    for (const move of moves()) move.progress(1)

    expect(heights()).toEqual([300, 340, 340])
  })

  test('shrinks a row too big for the corner clear of it, at rest and slid, at one size', async () => {
    arrangement = riding(rowOf({ parts: TOO_TALL }))
    mountRow({ ...CORNER, down: 0 })
    const at_rest = poses()

    expectClear(TOO_TALL, 0)
    for (const { scale, y } of at_rest) expect([scale, y]).toEqual([expect.closeTo(0.75), 300])

    await meet({ down: 90 })
    moves()[0].progress(1)

    expectClear(TOO_TALL, 90)
    expect(poses().map(({ scale }) => scale)).toEqual(at_rest.map(({ scale }) => scale))
  })

  test('with reduced motion, a row too big for the corner is clear at once', async () => {
    motion.prefers_reduced_motion = true
    mountRow({ ...CORNER, down: 0 })

    await show({ arrangement: riding(rowOf({ parts: TOO_TALL })) })
    expect(moves()).toEqual([])
    expectClear(TOO_TALL, 0)

    await meet({ down: 90 })
    expect(moves()).toEqual([])
    expectClear(TOO_TALL, 90)
  })

  test('a new row and a new corner together start the move from the pose on screen', async () => {
    const corner = { ...CORNER, left: 230, bottom: 250, down: 0 }
    arrangement = riding(rowOf({ parts: TOO_TALL }))
    mountRow({ ...CORNER, down: 0 })
    const on_screen = poses()

    await show({
      arrangement: riding(rowOf({ parts: TOO_TALL, middle: 150 })),
      obstacle: corner
    })
    expect(poses()).toEqual(on_screen)

    for (const move of moves()) move.progress(1)
    expect(stage.pose_of('middle').x).toBe(150)
    for (const pose of poses()) expect(clearsCorner(corner, pose, TOO_TALL)).toBe(true)
  })
})

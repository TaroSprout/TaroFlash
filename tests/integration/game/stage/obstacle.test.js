import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vite-plus/test'
import { effectScope } from 'vue'
import { inSlots, NO_OBSTACLE, useTrack } from '@/game/stage'
import { registerMotionEases } from '@/utils/motion/eases'
import { motionStoreStub } from '@tests/fixtures/motion'
import { moves } from '@tests/helpers/unfinished-moves'
import { Label, objectAt } from '@tests/support/game/stage/labelled-object'
import { GameStage } from '@tests/support/game/stage/stage'

const motion = vi.hoisted(() => ({ prefers_reduced_motion: false }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub(motion) }))

const NAMES = ['left', 'middle', 'right']
const FEEL = { hold: 0.5, give: 0.12, snap: 22, lag: 0 }
const CORNER = { left: 260, bottom: 150, seconds: 0.4 }

let scope, stage, track, arrangement

function lookAt(stop, { x }) {
  return { x: 200 + 120 * (stop - x), y: 300, tilt: 0, scale: 1 }
}

function heights() {
  return NAMES.map((name) => stage.pose_of(name).y)
}

function slideShown() {
  return stage.root.element.style.getPropertyValue('--obstacle-slide')
}

function meet(obstacle) {
  return stage.setProps({ obstacle: { ...CORNER, ...obstacle } })
}

function mountRow(obstacle) {
  stage = GameStage.mount({ props: { arrangement, obstacle } })
}

beforeAll(registerMotionEases)

beforeEach(() => {
  motion.prefers_reduced_motion = false
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(100)
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(200)

  scope = effectScope()
  track = scope.run(() =>
    useTrack({ stops: () => NAMES, starts_on: 'middle', grip: inSlots(FEEL) })
  )

  const row = { x: track, lookAt }
  const riding = NAMES.map((id, stop) => ({
    id,
    component: Label,
    props: { name: id },
    depth: 0,
    ride: { row, stop }
  }))
  arrangement = [...riding, objectAt('resting', { x: 320, y: 100 })]
})

afterEach(() => {
  stage.unmount()
  scope.stop()
  for (const move of moves()) move.kill()
  vi.restoreAllMocks()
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
})

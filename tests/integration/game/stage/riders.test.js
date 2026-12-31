import { test, expect, beforeAll, beforeEach, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import { effectScope, h, nextTick, shallowRef } from 'vue'
import { useTrack } from '@/game/stage'
import { registerMotionEases } from '@/utils/motion/eases'
import { motionStoreStub } from '@tests/fixtures/motion'
import { moves } from '@tests/helpers/unfinished-moves'
import { GameStage } from '@tests/support/game/stage/stage'

const motion = vi.hoisted(() => ({ prefers_reduced_motion: false }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub(motion) }))

const NARROW = { middle: 200, gap: 100 }
const WIDE = { middle: 600, gap: 300 }

let stage, scope, track, chosen, arrangement

function row({ middle, gap }, names = ['box', 'book', 'cup']) {
  return names.map((id, stop) => ({
    id,
    component: () => id,
    placement: { x: 0, y: 0, tilt: 0, scale: 1, depth: 0 },
    ride: {
      track,
      stop,
      lookAt: (at) => ({
        x: middle + gap * (stop - at),
        y: 0,
        tilt: 0,
        scale: 1
      })
    }
  }))
}

function placeOf(name) {
  return stage.pose_of(name).x
}

function layRow() {
  arrangement = shallowRef(row(NARROW))
  stage = GameStage.mount_within(() => h(GameStage.component, { arrangement: arrangement.value }))
}

function rearrange(next) {
  arrangement.value = next

  return nextTick()
}

beforeAll(registerMotionEases)

beforeEach(() => {
  motion.prefers_reduced_motion = false
  chosen = 0
  scope = effectScope()
  track = scope.run(() =>
    useTrack({
      lastStop: () => 2,
      chosenStop: () => chosen,
      onChoose: (stop) => (chosen = stop)
    })
  )
  layRow()
})

afterEach(() => {
  stage.unmount()
  scope.stop()
  gsap.globalTimeline.clear()
})

test('each object is drawn where its ride puts it, and follows the track', () => {
  expect([placeOf('box'), placeOf('cup')]).toEqual([200, 400])

  track.pullTo(0.5)

  expect([placeOf('box'), placeOf('cup')]).toEqual([150, 350])
  expect(moves()).toEqual([])
})

test('drawing the same rides again restarts nothing', async () => {
  track.settleOn(2)
  const running = moves()
  const again = arrangement.value.map((object) => ({ ...object }))

  await rearrange(again)

  expect(moves()).toEqual(running)
})

test('a new look blends from the last one drawn while the track carries on', async () => {
  track.settleOn(1)
  const [settling] = moves()

  await rearrange(row(WIDE))
  expect(placeOf('book')).toBe(300)
  settling.progress(1)
  expect(placeOf('book')).toBe(300)

  for (const blend of moves()) blend.progress(0.5)
  expect(placeOf('book')).toBeGreaterThan(300)
  expect(placeOf('book')).toBeLessThan(600)

  for (const move of moves()) move.progress(1)
  expect(placeOf('book')).toBe(600)
  expect(chosen).toBe(1)
})

test('with reduced motion, a new look is drawn at once', async () => {
  motion.prefers_reduced_motion = true
  stage.unmount()
  layRow()

  await rearrange(row(WIDE))

  expect(placeOf('book')).toBe(900)
  expect(moves()).toEqual([])
})

test('when the chosen object’s stop changes, the row stays on it', async () => {
  track.settleOn(2)
  for (const move of moves()) move.progress(1)

  chosen = 1
  await rearrange(row(NARROW, ['book', 'cup']))
  expect(placeOf('cup')).toBe(200)

  for (const move of moves()) move.progress(1)
  expect(placeOf('cup')).toBe(200)
  expect(track.at()).toBe(1)
})

test('an object that leaves stops following, and its blend stops', async () => {
  const el = stage.object('cup')
  await rearrange(row(WIDE))
  expect(moves()).toHaveLength(3)

  await rearrange([])
  const left_at = el.style.transform
  track.pullTo(1)

  expect(moves()).toEqual([])
  expect(el.style.transform).toBe(left_at)
})

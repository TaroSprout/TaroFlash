import { test, expect, beforeAll, beforeEach, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import { effectScope, h, nextTick, shallowRef } from 'vue'
import { freely, useTrack } from '@/game/stage'
import { registerMotionEases } from '@/utils/motion/eases'
import { motionStoreStub } from '@tests/fixtures/motion'
import { moves } from '@tests/helpers/unfinished-moves'
import { GameStage } from '@tests/support/game/stage/stage'

const motion = vi.hoisted(() => ({ prefers_reduced_motion: false }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub(motion) }))

const NARROW = { middle: 200, gap: 100 }
const WIDE = { middle: 600, gap: 300 }

let stage, scope, track, stops, arrangement, narrow, wide

function rowOn(row_track, { middle, gap }) {
  return {
    x: row_track,
    lookAt: (stop, { x }) => ({ x: middle + gap * (stop - x), y: 0, tilt: 0, scale: 1 })
  }
}

function riding(row, names = ['box', 'book', 'cup']) {
  return names.map((id, stop) => ({
    id,
    component: () => id,
    depth: 0,
    ride: { row, stop }
  }))
}

function makeTrack(ids = () => stops.value) {
  return scope.run(() => useTrack({ stops: ids, grip: freely() }))
}

const SPOT = { x: 500, y: 40, tilt: 5, scale: 0.5 }

function resting(id, options) {
  return { id, component: () => id, placement: { ...SPOT, depth: 0 }, ...options }
}

function leaveTrack(options) {
  const [box, ...others] = arrangement.value

  return rearrange([resting(box.id, options), ...others])
}

function joinTrack() {
  const [joining] = riding(narrow)
  const [, ...others] = arrangement.value

  return rearrange([joining, ...others])
}

function finishMoves() {
  for (const move of moves()) move.progress(1)
}

function placeOf(name) {
  return stage.pose_of(name).x
}

function layRow() {
  arrangement = shallowRef(riding(narrow))
  stage = GameStage.mount_within(() => h(GameStage.component, { arrangement: arrangement.value }))
}

function rearrange(next) {
  arrangement.value = next

  return nextTick()
}

function changeStops(names) {
  stops.value = names

  return rearrange(riding(narrow, names))
}

beforeAll(registerMotionEases)

beforeEach(() => {
  motion.prefers_reduced_motion = false
  stops = shallowRef(['box', 'book', 'cup'])
  scope = effectScope()
  track = makeTrack()
  narrow = rowOn(track, NARROW)
  wide = rowOn(track, WIDE)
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

  await rearrange(riding(wide))
  expect(placeOf('book')).toBe(300)
  settling.progress(1)
  expect(placeOf('book')).toBe(300)

  for (const blend of moves()) blend.progress(0.5)
  expect(placeOf('book')).toBeGreaterThan(300)
  expect(placeOf('book')).toBeLessThan(600)

  for (const move of moves()) move.progress(1)
  expect(placeOf('book')).toBe(600)
  expect(track.selected_stop.value).toBe(1)
})

test('with reduced motion, a new look is drawn at once', async () => {
  motion.prefers_reduced_motion = true
  stage.unmount()
  layRow()

  await rearrange(riding(wide))

  expect(placeOf('book')).toBe(900)
  expect(moves()).toEqual([])
})

test('when the chosen object’s stop changes, the row stays on it', async () => {
  track.settleOn(2)
  for (const move of moves()) move.progress(1)

  await changeStops(['book', 'cup'])
  expect(placeOf('cup')).toBe(200)

  for (const move of moves()) move.progress(1)
  expect(placeOf('cup')).toBe(200)
  expect(track.at()).toBe(1)
})

test('an object whose stop changes in the same row blends to its new stop, and the others stay', async () => {
  await changeStops(['box', 'cup'])
  expect(placeOf('cup')).toBe(400)
  const blends = moves()
  expect(blends).toHaveLength(1)

  blends[0].progress(0.5)
  expect(placeOf('cup')).toBeGreaterThan(300)
  expect(placeOf('cup')).toBeLessThan(400)

  blends[0].progress(1)
  expect([placeOf('box'), placeOf('cup')]).toEqual([200, 300])
})

test('a new arrangement has each track take in its stops once, however many objects ride it', async () => {
  const other_track = makeTrack(() => ['card', 'coin'])
  const others = riding(rowOn(other_track, WIDE), ['card', 'coin'])
  const takes = [track, other_track].map((each) => vi.spyOn(each, 'takeInStops'))

  await rearrange([...arrangement.value, ...others])

  expect(takes.map((take) => take.mock.calls.length)).toEqual([1, 1])
})

test('an object whose own stop stays put is redrawn when the chosen one is renumbered', async () => {
  track.settleOn(1)
  finishMoves()
  expect(placeOf('box')).toBe(100)

  await changeStops(['box', 'new', 'book', 'cup'])

  expect(placeOf('box')).toBe(0)
  expect(placeOf('book')).toBe(200)
})

test('an object that leaves stops following, and its blend stops', async () => {
  const el = stage.object('cup')
  await rearrange(riding(wide))
  expect(moves()).toHaveLength(3)

  await rearrange([])
  const left_at = el.style.transform
  track.pullTo(1)

  expect(moves()).toEqual([])
  expect(el.style.transform).toBe(left_at)
})

test('an object that leaves the track moves to its spot from where it is, and the track never moves it again', async () => {
  track.pullTo(0.5)

  await leaveTrack()
  expect(placeOf('box')).toBe(150)
  const [move] = stage.moves_of('box')
  expect(move.duration()).toBe(0.3)

  move.progress(0.5)
  const midway = placeOf('box')
  track.pullTo(1)
  expect(placeOf('box')).toBe(midway)

  move.progress(1)
  track.pullTo(2)
  expect(stage.pose_of('box')).toEqual(SPOT)
})

test('an object that leaves the track on a journey plays that move, once', async () => {
  const journey = { to: 'spot', duration: 0.7, ease: 'none', onStart: vi.fn() }

  await leaveTrack({ journey })
  const [move] = stage.moves_of('box')
  move.progress(0.5)
  await leaveTrack({ journey })

  expect(stage.moves_of('box')).toEqual([move])
  expect(move.duration()).toBe(0.7)
  move.progress(1)
  expect(journey.onStart).toHaveBeenCalledTimes(1)
  expect(stage.pose_of('box')).toEqual(SPOT)
})

test('an object caught mid-move joins the track from there, and ends exactly on it', async () => {
  await leaveTrack()
  const [old_move] = stage.moves_of('box')
  old_move.progress(0.5)
  const midway = placeOf('box')

  await joinTrack()
  expect(midway).toBeGreaterThan(200)
  expect(placeOf('box')).toBeCloseTo(midway)
  expect(stage.moves_of('box')).toEqual([])

  const [blend] = moves()
  blend.progress(0.5)
  track.pullTo(1)
  blend.progress(1)
  expect(stage.pose_of('box')).toEqual({ x: 100, y: 0, tilt: 0, scale: 1 })
})

test('an object that leaves while still blending on starts from there, with one move running', async () => {
  await leaveTrack()
  finishMoves()
  await joinTrack()
  const [blend] = moves()
  blend.progress(0.5)
  const midway = placeOf('box')

  await leaveTrack()

  expect(midway).toBeGreaterThan(200)
  expect(midway).toBeLessThan(500)
  expect(placeOf('box')).toBeCloseTo(midway)
  expect(moves()).toEqual(stage.moves_of('box'))
  expect(moves()).toHaveLength(1)
})

test('with reduced motion, leaving and joining the track both happen at once', async () => {
  motion.prefers_reduced_motion = true
  stage.unmount()
  layRow()

  await leaveTrack()
  expect(stage.pose_of('box')).toEqual(SPOT)
  expect(moves()).toEqual([])

  await joinTrack()
  expect(placeOf('box')).toBe(200)
  expect(moves()).toEqual([])
})

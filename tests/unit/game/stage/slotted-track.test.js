import { describe, test, expect, beforeAll, beforeEach, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import { shallowRef } from 'vue'
import { useSlottedTrack } from '@/game/stage'
import { trailBehind } from '@/game/stage/trail'
import { registerMotionEases } from '@/utils/motion/eases'
import { motionStoreStub } from '@tests/fixtures/motion'
import { withSetup } from '@tests/helpers/mount-composable'
import { moves } from '@tests/helpers/unfinished-moves'

const motion = vi.hoisted(() => ({ prefers_reduced_motion: false }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub(motion) }))

const STOPS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
const FEEL = { hold: 0.6, give: 0.12, snap: 22, lag: 0.5 }
const FRAME_MS = 10
const SLOW = 0.5

let track, stops, onPass, onChoose, unmount

function layTrack(starts_on, keepsGone) {
  unmount?.()
  stops = shallowRef(STOPS)
  onPass = vi.fn()
  onChoose = vi.fn()

  const options = { stops: () => stops.value, starts_on, keepsGone, onPass, onChoose }
  const mounted = withSetup(() => useSlottedTrack({ ...options, feel: () => FEEL }))
  track = mounted.result
  unmount = mounted.unmount
}

function pull(by, { per_second }) {
  const frames = Math.round((Math.abs(by) / per_second) * (1000 / FRAME_MS))
  const start = track.hold()

  for (let frame = 1; frame <= frames; frame++) {
    vi.advanceTimersByTime(FRAME_MS)
    track.pullTo(start + (by * frame) / frames)
  }
}

function placesUntilRest() {
  const [move] = moves()

  return Array.from({ length: 401 }, (_, step) => {
    move?.progress(step / 400)

    return track.at()
  })
}

beforeAll(registerMotionEases)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  motion.prefers_reduced_motion = false
  layTrack()
})

afterEach(() => {
  unmount()
  gsap.globalTimeline.clear()
  vi.useRealTimers()
})

describe('pulling against a slot', () => {
  test('gives a little and no more, however long it is held', () => {
    pull(0.55, { per_second: SLOW })
    placesUntilRest()

    expect(track.selected_stop.value).toBe(0)
    expect(track.at()).toBeGreaterThan(0.1)
    expect(track.at()).toBeLessThanOrEqual(FEEL.give)
  })

  test('pulled far enough, springs into the next slot while still held, never past it', () => {
    pull(0.62, { per_second: SLOW })
    expect(track.selected_stop.value).toBe(1)

    const places = placesUntilRest()

    expect(places[0]).toBeLessThan(0.3)
    expect(Math.max(...places)).toBeLessThanOrEqual(1 + FEEL.give)
    expect(track.at()).toBeCloseTo(1, 1)
  })

  test('held anywhere, always rests in a slot, give aside', () => {
    for (const by of [0.3, 0.9, 1.4, 2.1, 2.9]) {
      layTrack()
      pull(by, { per_second: SLOW })
      placesUntilRest()

      const from_slot = Math.abs(track.at() - track.selected_stop.value)
      expect(from_slot).toBeLessThanOrEqual(FEEL.give)
    }
  })

  test.each([
    ['first', 'a', -1, 0],
    ['last', 'h', 1, 7]
  ])(
    'past the %s slot, it stretches further the harder it is pulled, and springs back',
    (_, first, way, stop) => {
      const stretches = [0.5, 1.5, 3].map((by) => {
        layTrack(first)
        pull(by * way, { per_second: SLOW })
        placesUntilRest()

        return (track.at() - stop) * way
      })

      expect(stretches[1]).toBeGreaterThan(stretches[0])
      expect(stretches[2]).toBeGreaterThan(stretches[1])
      expect(stretches[2]).toBeLessThan(0.5)

      track.letGo()
      placesUntilRest()
      expect(track.at()).toBe(stop)
      expect(track.selected_stop.value).toBe(stop)
    }
  )
})

describe('letting go', () => {
  test.each([
    ['a slow, short pull goes back', 0.3, SLOW, 0],
    ['a quick, short swipe goes one along', 0.3, 5, 1],
    ['a normal swipe that already gave goes no further', 0.9, 8, 1],
    ['a hard flick goes past several', 0.45, 15, 4]
  ])('%s', (_, by, per_second, stop) => {
    pull(by, { per_second })
    track.letGo()

    const places = placesUntilRest()

    expect(track.selected_stop.value).toBe(stop)
    expect(track.at()).toBe(stop)
    expect(Math.max(...places)).toBeLessThanOrEqual(stop || FEEL.give)
  })

  test('passes each stop on the way once', () => {
    pull(0.45, { per_second: 15 })
    track.letGo()

    placesUntilRest()

    expect(onPass).toHaveBeenCalledTimes(4)
  })

  test('a redraw just before the next stop still lets it be passed', () => {
    track.settleOn(1)
    const [move] = moves()
    for (let step = 0; track.at() < 0.9; step++) move.progress(step / 400)

    track.takeInStops()
    move.progress(1)

    expect(onPass).toHaveBeenCalledTimes(1)
  })

  test('caught mid-flight, drops into the next slot on its way', () => {
    track.settleOn(6)
    moves()[0].progress(0.3)
    const caught = track.at()

    track.hold()
    expect(track.at()).toBeCloseTo(caught)
    placesUntilRest()

    expect(track.at()).toBe(Math.ceil(caught))
    expect(track.at()).toBeLessThan(6)
  })
})

describe('settling on a stop it is sent to', () => {
  test('says once when it arrives, and never when caught first', () => {
    const onArrive = vi.fn()

    track.settleOn(3, onArrive)
    expect(onArrive).not.toHaveBeenCalled()
    placesUntilRest()
    expect(onArrive).toHaveBeenCalledTimes(1)

    track.settleOn(0, onArrive)
    track.hold()
    placesUntilRest()
    expect(onArrive).toHaveBeenCalledTimes(1)
  })

  test('with reduced motion, lands and arrives inside the call', () => {
    motion.prefers_reduced_motion = true
    layTrack()
    const onArrive = vi.fn()

    track.settleOn(3, onArrive)

    expect(track.at()).toBe(3)
    expect(onArrive).toHaveBeenCalledTimes(1)
  })
})

describe('trailing behind the track', () => {
  function fallBehind(stop) {
    layTrack()
    const trail = trailBehind({ track, stop, onMove: vi.fn() })
    track.settleOn(1)
    moves()[0]?.progress(0.2)
    const behind = track.at() - trail.at()
    trail.stop()

    return behind
  }

  test('a box further from the centre falls further behind, but not enough to overlap', () => {
    const near = fallBehind(1)
    const far = fallBehind(3)

    expect(near).toBeGreaterThan(0)
    expect(far).toBeGreaterThan(near)
    expect(far - near).toBeLessThanOrEqual(0.1 * 2)
  })

  test('with reduced motion, nothing falls behind', () => {
    motion.prefers_reduced_motion = true

    expect(fallBehind(3)).toBe(0)
  })
})

describe('starting on a stop', () => {
  test('is settled there from the start, in silence', () => {
    layTrack('c')

    expect([track.selected_stop.value, track.selected_id.value, track.at()]).toEqual([2, 'c', 2])
    expect(moves()).toEqual([])
    expect(onChoose).not.toHaveBeenCalled()
    expect(onPass).not.toHaveBeenCalled()

    track.settleOn(3)
    placesUntilRest()
    expect(onPass).toHaveBeenCalledTimes(1)
  })

  test('falls back to the first stop when that one is unknown', () => {
    layTrack('z')

    expect([track.selected_stop.value, track.selected_id.value, track.at()]).toEqual([0, 'a', 0])
  })
})

describe('a selected stop that is removed', () => {
  let keeps

  beforeEach(() => {
    keeps = shallowRef(true)
    layTrack('c', () => keeps.value)
    stops.value = STOPS.filter((id) => id !== 'c')
  })

  test.each([
    ['the new stops are taken in again', () => track.takeInStops()],
    ['the track is held', () => track.hold()],
    ['the track goes back', () => track.goBack()]
  ])('stays selected, when asked to, as %s', (_, act) => {
    track.takeInStops()
    act()

    expect(track.selected_id.value).toBe('c')
    expect(onChoose).not.toHaveBeenCalled()
    expect(onPass).not.toHaveBeenCalled()
  })

  test('gives way to the first once it is no longer kept', () => {
    track.takeInStops()

    keeps.value = false
    expect(track.selected_id.value).toBe('a')

    track.takeInStops()
    keeps.value = true
    expect(track.selected_id.value).toBe('a')
  })

  test('is selected where it was, in silence, when it returns', () => {
    track.takeInStops()

    stops.value = STOPS
    track.takeInStops()

    expect([track.selected_id.value, track.at()]).toEqual(['c', 2])
    expect(onPass).not.toHaveBeenCalled()
  })
})

test('nothing plays once its owner is gone', () => {
  pull(0.55, { per_second: SLOW })
  unmount()
  expect(moves()).toEqual([])

  track.goBack()

  expect(moves()).toEqual([])
})

import { describe, test, expect, beforeAll, beforeEach, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import { freely, useTrack } from '@/game/stage'
import { registerMotionEases } from '@/utils/motion/eases'
import { motionStoreStub } from '@tests/fixtures/motion'
import { withSetup } from '@tests/helpers/mount-composable'
import { moves } from '@tests/helpers/unfinished-moves'

const motion = vi.hoisted(() => ({ prefers_reduced_motion: false }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub(motion) }))

const STOPS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j']
const LAST_STOP = STOPS.length - 1
const FRAME_MS = 10

let track, onChoose, unmount

function advanceTo(progress) {
  for (const move of moves()) move.progress(progress)
}

function pull(by, { per_second }) {
  const frames = Math.round((Math.abs(by) / per_second) * (1000 / FRAME_MS))
  const start = track.hold()

  for (let frame = 1; frame <= frames; frame++) {
    vi.advanceTimersByTime(FRAME_MS)
    track.pullTo(start + (by * frame) / frames)
  }
}

function layTrack(first = 0, swipeAfter) {
  unmount?.()
  onChoose = vi.fn()

  const options = { stops: () => STOPS, onChoose, grip: freely({ swipeAfter }) }
  const mounted = withSetup(() => useTrack(options))
  track = mounted.result
  unmount = mounted.unmount

  track.settleOn(first)
  advanceTo(1)
  onChoose.mockClear()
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

describe('letting go', () => {
  test.each([
    ['a slow pull goes back', 0, 0.3, 0.5, 0],
    ['a quick one goes one along', 0, 0.2, 2.7, 1],
    ['a normal swipe goes no further than the next', 0, 0.6, 10, 1],
    ['one dragged past the next stays where it was carried', 0, 1.8, 6, 2],
    ['a hard flick breaks free past several', 0, 0.6, 15, 4],
    ['a flick past the last stops on it', 8, 0.5, 20, 9],
    ['a flick past the first stops on it', 1, -0.5, 20, 0]
  ])('%s', (_, first, by, per_second, stop) => {
    layTrack(first)
    pull(by, { per_second })

    track.letGo()

    expect(track.selected_stop.value).toBe(stop)
    advanceTo(1)
    expect(track.at()).toBe(stop)
  })

  test('chooses once, as it lets go, and not at all when it goes back', () => {
    pull(0.6, { per_second: 15 })
    track.letGo()
    expect(onChoose).toHaveBeenCalledTimes(1)
    expect(track.selected_stop.value).toBe(4)
    advanceTo(1)

    pull(0.3, { per_second: 0.5 })
    track.letGo()
    advanceTo(1)

    expect(onChoose).toHaveBeenCalledTimes(1)
  })

  test('a normal swipe lands on its box without running far past it', () => {
    pull(0.9, { per_second: 10 })
    track.letGo()
    const [move] = moves()

    const places = Array.from({ length: 100 }, (_, step) => {
      move.progress(step / 100)

      return track.at()
    })

    expect(Math.max(...places)).toBeLessThan(1.1)
  })

  test('a second swipe during the first moves one box further', () => {
    pull(0.4, { per_second: 8 })
    track.letGo()
    moves()[0].progress(0.05)
    expect(track.at()).toBeLessThan(1)

    pull(0.4, { per_second: 8 })
    track.letGo()

    expect(track.selected_stop.value).toBe(2)
  })

  test('a pause first leaves no speed', () => {
    pull(0.4, { per_second: 12 })
    vi.advanceTimersByTime(101)

    track.letGo()

    expect(onChoose).not.toHaveBeenCalled()
  })

  test('leaves at the finger’s speed', () => {
    pull(0.6, { per_second: 15 })

    track.letGo()
    const [move] = moves()
    move.time(0.01)

    const speed = (track.at() - 0.6) / 0.01
    expect(speed).toBeGreaterThan(15 * 0.9)
    expect(speed).toBeLessThan(15 * 1.1)
  })
})

describe('letting go of a track with its own swipe distance', () => {
  const PX = 1 / 1024
  const SLOW = 0.1

  test.each([
    ['50px stays', 1, 50 * PX, SLOW, 1],
    ['51px moves on', 1, 51 * PX, SLOW, 2],
    ['51px moves back', 1, -51 * PX, SLOW, 0],
    ['a long, hard flick moves only one', 1, 2.5, 20, 2],
    ['51px past the last stays on it', LAST_STOP, 51 * PX, SLOW, LAST_STOP]
  ])('%s', (_, first, by, per_second, stop) => {
    layTrack(first, () => 50 * PX)
    pull(by, { per_second })

    track.letGo()

    expect(track.selected_stop.value).toBe(stop)
    advanceTo(1)
    expect(track.at()).toBe(stop)
  })

  test('a flick back towards the start cancels the swipe', () => {
    layTrack(0, () => 50 * PX)
    const start = track.hold()
    track.pullTo(start + 0.5)
    vi.advanceTimersByTime(101)
    track.pullTo(start + 0.5)
    vi.advanceTimersByTime(50)
    track.pullTo(start + 0.3)

    track.letGo()

    expect(track.selected_stop.value).toBe(0)
  })

  test('caught mid-move, a short drag either way keeps the stop it was heading for', () => {
    for (const by of [40 * PX, -40 * PX]) {
      layTrack(0, () => 50 * PX)
      track.settleOn(1)
      advanceTo(0.2)
      pull(by, { per_second: SLOW })
      track.letGo()

      expect(track.selected_stop.value).toBe(1)
    }
  })
})

describe('moving', () => {
  test('catching it mid-coast keeps it where it is', () => {
    pull(0.6, { per_second: 15 })
    track.letGo()
    advanceTo(0.3)
    const caught = track.at()

    expect(track.hold()).toBe(caught)

    expect(caught).toBeGreaterThan(0.6)
    expect(caught).toBeLessThan(4)
    expect(track.at()).toBe(caught)
    expect(moves()).toEqual([])
  })

  test.each([
    ['first', -1, 0],
    ['last', 1, LAST_STOP]
  ])('gives less and less past the %s stop, never half a stop', (_, way, end) => {
    const past = [0.1, 1, 10, 100].map((raw) => {
      track.pullTo(end + way * raw)

      return (track.at() - end) * way
    })

    expect(past[0]).toBeGreaterThan(0.08)
    expect(past).toEqual([...past].sort((a, b) => a - b))
    expect(past.at(-1)).toBeLessThan(0.5)
  })

  test('a pull never says it moved on, however far it goes', () => {
    const start = track.hold()

    expect([0.3, 2, -4].map((by) => track.pullTo(start + by))).toEqual([false, false, false])
    expect(track.selected_stop.value).toBe(0)
  })

  test('settles on a stop it is sent to, and stays put when already there', () => {
    track.settleOn(0)
    expect(moves()).toEqual([])

    track.settleOn(4)
    expect(onChoose).toHaveBeenCalledTimes(1)
    expect(track.selected_stop.value).toBe(4)
    advanceTo(1)

    expect(track.at()).toBe(4)
  })
})

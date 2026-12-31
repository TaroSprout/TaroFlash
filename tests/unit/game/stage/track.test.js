import { describe, test, expect, beforeAll, beforeEach, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import { useTrack } from '@/game/stage'
import { registerMotionEases } from '@/utils/motion/eases'
import { motionStoreStub } from '@tests/fixtures/motion'
import { withSetup } from '@tests/helpers/mount-composable'
import { moves } from '@tests/helpers/unfinished-moves'

const motion = vi.hoisted(() => ({ prefers_reduced_motion: false }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub(motion) }))

const LAST_STOP = 9
const FRAME_MS = 10

let track, chosen, onChoose, unmount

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

function layTrack(first = 0) {
  unmount?.()
  chosen = first
  onChoose = vi.fn((stop) => (chosen = stop))

  const options = { lastStop: () => LAST_STOP, chosenStop: () => chosen, onChoose }
  const mounted = withSetup(() => useTrack(options))
  track = mounted.result
  unmount = mounted.unmount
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

    expect(chosen).toBe(stop)
    advanceTo(1)
    expect(track.at()).toBe(stop)
  })

  test('chooses once, as it lets go, and not at all when it goes back', () => {
    pull(0.6, { per_second: 15 })
    track.letGo()
    expect(onChoose.mock.calls).toEqual([[4]])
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

    expect(chosen).toBe(2)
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

  test('settles on a stop it is sent to, and stays put when already there', () => {
    track.settleOn(0)
    expect(moves()).toEqual([])

    track.settleOn(4)
    expect(onChoose.mock.calls).toEqual([[4]])
    advanceTo(1)

    expect(track.at()).toBe(4)
  })

  test('with reduced motion, it lands inside the call', () => {
    motion.prefers_reduced_motion = true
    layTrack()

    pull(0.6, { per_second: 15 })
    track.letGo()
    expect(track.at()).toBe(4)

    track.settleOn(1)
    expect(track.at()).toBe(1)
  })

  test('refitting sits on the chosen stop only once its number has changed', () => {
    const follower = vi.fn()
    track.follow(follower)
    track.settleOn(4)

    track.refit()
    expect(moves()).toHaveLength(1)

    chosen = 3
    track.refit()

    expect(track.at()).toBe(3)
    expect(moves()).toEqual([])
    expect(follower).toHaveBeenCalledTimes(1)
    expect(onChoose).toHaveBeenCalledTimes(1)
  })

  test('nothing runs on once its owner is gone', () => {
    track.settleOn(4)

    unmount()

    expect(moves()).toEqual([])
  })
})

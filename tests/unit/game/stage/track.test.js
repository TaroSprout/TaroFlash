import { describe, test, expect, beforeAll, beforeEach, afterEach, vi } from 'vite-plus/test'
import { gsap } from 'gsap'
import { shallowRef } from 'vue'
import { freely, inSlots, useTrack } from '@/game/stage'
import { registerMotionEases } from '@/utils/motion/eases'
import { motionStoreStub } from '@tests/fixtures/motion'
import { withSetup } from '@tests/helpers/mount-composable'
import { moves } from '@tests/helpers/unfinished-moves'

const motion = vi.hoisted(() => ({ prefers_reduced_motion: false }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub(motion) }))

const STOPS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
const SLOTS = inSlots({ hold: 0.6, give: 0.12, snap: 22, lag: 0.5 })

let track, stops, onPass, onChoose, unmount

function playTo(progress) {
  for (const move of moves()) move.progress(progress)
}

function finish() {
  for (let step = 0; step <= 400; step++) playTo(step / 400)
}

beforeAll(registerMotionEases)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  motion.prefers_reduced_motion = false
})

afterEach(() => {
  unmount()
  gsap.globalTimeline.clear()
  vi.useRealTimers()
})

describe.each([
  ['in slots', SLOTS],
  ['freely', freely()]
])('a track that moves %s', (_, grip) => {
  function layTrack(starts_on, keepsGone) {
    unmount?.()
    stops = shallowRef(STOPS)
    onPass = vi.fn()
    onChoose = vi.fn()

    const options = { stops: () => stops.value, grip, starts_on, keepsGone, onPass, onChoose }
    const mounted = withSetup(() => useTrack(options))
    track = mounted.result
    unmount = mounted.unmount
  }

  beforeEach(() => layTrack())

  describe('starting on a stop', () => {
    test('is settled there from the start, in silence', () => {
      layTrack('c')

      expect([track.selected_stop.value, track.selected_id.value, track.at()]).toEqual([2, 'c', 2])
      expect(moves()).toEqual([])
      expect(onChoose).not.toHaveBeenCalled()
      expect(onPass).not.toHaveBeenCalled()

      track.settleOn(3)
      finish()
      expect(onPass).toHaveBeenCalledTimes(1)
    })

    test('falls back to the first stop when that one is unknown', () => {
      layTrack('z')

      expect([track.selected_stop.value, track.selected_id.value, track.at()]).toEqual([0, 'a', 0])
    })
  })

  describe('settling on a stop it is sent to', () => {
    test('chooses it once, passes each stop on the way once, and lands exactly', () => {
      track.settleOn(4)
      expect(onChoose).toHaveBeenCalledTimes(1)
      finish()

      expect(track.at()).toBe(4)
      expect(onPass).toHaveBeenCalledTimes(4)
      expect(onChoose).toHaveBeenCalledTimes(1)
    })

    test('a step moves it by that many stops, never past the last', () => {
      track.step(2)
      finish()
      expect(track.at()).toBe(2)

      track.step(20)
      finish()
      expect(track.at()).toBe(STOPS.length - 1)
    })

    test('says once when it arrives, and never when caught first', () => {
      const onArrive = vi.fn()

      track.settleOn(3, onArrive)
      expect(onArrive).not.toHaveBeenCalled()
      finish()
      expect(onArrive).toHaveBeenCalledTimes(1)

      track.settleOn(0, onArrive)
      track.hold()
      finish()
      track.goBack()
      finish()
      expect(onArrive).toHaveBeenCalledTimes(1)
    })

    test('arrives inside the call when already there', () => {
      const onArrive = vi.fn()

      track.settleOn(0, onArrive)

      expect(onArrive).toHaveBeenCalledTimes(1)
      expect(onChoose).not.toHaveBeenCalled()
      expect(moves()).toEqual([])
    })

    test('with reduced motion, lands and arrives inside the call', () => {
      motion.prefers_reduced_motion = true
      layTrack()
      const onArrive = vi.fn()

      track.settleOn(3, onArrive)

      expect(track.at()).toBe(3)
      expect(onArrive).toHaveBeenCalledTimes(1)
    })

    test('followers hear a new selection before the row moves', () => {
      const heard = vi.fn(() => [track.selected_stop.value, track.at()])
      track.follow(heard)

      track.settleOn(4)

      expect(heard).toHaveLastReturnedWith([4, 0])
    })
  })

  describe('taking in new stops', () => {
    test.each([
      ['one is added before it', ['new', ...STOPS], 5],
      ['others are removed before it', STOPS.slice(2), 2],
      ['the stops are reordered', [...STOPS].reverse(), 3]
    ])('carries on settling on the selected stop, silently, when %s', (_, next, stop) => {
      track.settleOn(4)
      playTo(0.1)
      const to_go = 4 - track.at()
      onChoose.mockClear()
      onPass.mockClear()

      stops.value = next
      track.takeInStops()

      expect(to_go).toBeGreaterThan(0)
      expect(track.selected_stop.value).toBe(stop)
      expect(onPass).not.toHaveBeenCalled()
      finish()
      expect(track.at()).toBe(stop)
      expect(onChoose).not.toHaveBeenCalled()
    })

    test('ends on the first stop, silently, when the selected one is removed mid-settle', () => {
      track.settleOn(4)
      playTo(0.1)
      onChoose.mockClear()

      stops.value = STOPS.filter((id) => id !== 'e')
      track.takeInStops()
      finish()

      expect([track.selected_stop.value, track.at()]).toEqual([0, 0])
      expect(onChoose).not.toHaveBeenCalled()
    })

    test.each([
      ['a stop is added before it', ['new', 'a', 'b'], 1],
      ['the removed one returns', ['e', 'a', 'b'], 1]
    ])('the first stop, once it takes over, stays selected when %s', (_, next, stop) => {
      track.settleOn(4)
      stops.value = ['a', 'b']
      track.takeInStops()

      stops.value = next
      track.takeInStops()

      expect(track.selected_stop.value).toBe(stop)
    })

    test('with none left, going back plays nothing', () => {
      stops.value = []
      track.takeInStops()

      track.goBack()

      expect(track.selected_stop.value).toBe(0)
      expect(moves()).toEqual([])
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

  test('nothing plays on, or starts, once its owner is gone', () => {
    track.settleOn(4)
    playTo(0.1)
    unmount()
    expect(moves()).toEqual([])

    track.goBack()

    expect(moves()).toEqual([])
  })
})

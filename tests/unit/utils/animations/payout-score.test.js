import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'

const { timelines, makeTimeline, mockSet } = vi.hoisted(() => {
  const timelines = []

  function makeTimeline() {
    const state = { tweens: [], killed: false, onComplete: null }
    const tl = {
      state,
      to: (target, vars, position) => {
        state.tweens.push({ kind: 'to', target, vars, position })
        return tl
      },
      fromTo: (target, from, to, position) => {
        state.tweens.push({ kind: 'fromTo', target, from, to, position })
        return tl
      },
      call: () => tl,
      eventCallback: (_name, cb) => {
        state.onComplete = cb
        return tl
      },
      play: () => tl,
      progress: () => tl,
      kill: () => {
        state.killed = true
        return tl
      }
    }
    timelines.push(tl)
    return tl
  }

  return { timelines, makeTimeline, mockSet: vi.fn() }
})

vi.mock('gsap', () => ({
  gsap: {
    timeline: () => makeTimeline(),
    isTweening: vi.fn(() => false),
    set: mockSet,
    registerPlugin: vi.fn()
  }
}))

vi.mock('gsap/CustomEase', () => ({
  CustomEase: { create: (name) => name }
}))

const { tier } = vi.hoisted(() => ({ tier: { factors: { duration: 1 } } }))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => tier }))

import {
  fillScore,
  heroLeave,
  legendLeave,
  measureScore,
  morphScore,
  placeHero,
  placeScore,
  popCount,
  releaseScore,
  scoreCrossings,
  sweepStops
} from '@/utils/animations/payout-score'

const EMPTY_CLIP = 'inset(0% 100% 0% 0% round 9999px)'

function playedTimeline() {
  return timelines[timelines.length - 1]
}

function box(geometry, parent = null) {
  const el = document.createElement('div')
  const values = {
    offsetTop: 0,
    offsetLeft: 0,
    offsetWidth: 0,
    offsetHeight: 0,
    ...geometry,
    offsetParent: parent
  }

  for (const [name, value] of Object.entries(values)) {
    Object.defineProperty(el, name, { configurable: true, value })
  }

  return el
}

function scoreParts() {
  return {
    track: document.createElement('span'),
    plate: document.createElement('span'),
    chrome: [document.createElement('span'), document.createElement('span')]
  }
}

function sweepTo(tween, ratio) {
  tween.target.ratio = ratio
  tween.vars.onUpdate()
}

describe('payout-score', () => {
  beforeEach(() => {
    timelines.length = 0
    mockSet.mockClear()
    tier.factors.duration = 1
  })

  describe('scoreCrossings', () => {
    test('emits one crossing per card, in bar order, at its share of the whole bar', () => {
      const crossings = scoreCrossings([2, 0, 3, 1])

      expect(crossings.map(({ segment }) => segment)).toEqual([0, 0, 2, 2, 2, 3])
      expect(crossings.map(({ at }) => at)).toEqual(
        [1, 2, 3, 4, 5, 6].map((card) => expect.closeTo(card / 6, 5))
      )
    })

    test('a session with no cards has no crossings', () => {
      expect(scoreCrossings([0, 0, 0, 0])).toEqual([])
    })
  })

  describe('sweepStops', () => {
    test('stops at the end of each colour that has cards', () => {
      const crossings = scoreCrossings([2, 0, 1, 1])

      expect(sweepStops(crossings)).toEqual([0.5, 0.75, 1])
    })

    test('a session with no cards sweeps straight to the end', () => {
      expect(sweepStops([])).toEqual([1])
    })
  })

  describe('measureScore', () => {
    test('centres the dock in the frame and stretches the track from the dock left edge to its full width', () => {
      const frame = box({ offsetTop: 50, offsetHeight: 800 })
      const dock = box(
        { offsetTop: 100, offsetLeft: 20, offsetWidth: 336, offsetHeight: 60 },
        frame
      )
      const track = box({ offsetTop: 40, offsetLeft: 14, offsetWidth: 280 }, dock)

      expect(measureScore(frame, dock, track)).toEqual({ y: 270, x: -14, scale_x: 1.2 })
    })

    test('a track with no width keeps its scale', () => {
      const frame = box({ offsetHeight: 800 })
      const dock = box({ offsetWidth: 336 }, frame)
      const track = box({}, dock)

      expect(measureScore(frame, dock, track).scale_x).toBe(1)
    })
  })

  describe('placement', () => {
    const POSE = { y: 270, x: -14, scale_x: 1.2 }

    test('placeHero lifts the hero to the score offset', () => {
      const hero = document.createElement('div')

      placeHero(hero, POSE)

      expect(mockSet).toHaveBeenCalledWith(hero, { y: 270 })
    })

    test('placeScore drops the dock, stretches and empties the track, and hides the plate and chrome', () => {
      const dock = document.createElement('div')
      const parts = scoreParts()

      placeScore(dock, parts, POSE)

      expect(mockSet).toHaveBeenCalledWith(dock, { y: 270 })
      expect(mockSet).toHaveBeenCalledWith(parts.track, {
        x: -14,
        scaleX: 1.2,
        transformOrigin: 'left center',
        clipPath: EMPTY_CLIP
      })
      expect(mockSet).toHaveBeenCalledWith([parts.plate, ...parts.chrome], { opacity: 0 })
    })

    test('releaseScore hands every score part back to its stylesheet', () => {
      const dock = document.createElement('div')
      const parts = scoreParts()

      releaseScore(dock, parts)

      expect(mockSet).toHaveBeenCalledWith([dock, parts.track, parts.plate, ...parts.chrome], {
        clearProps: 'transform,opacity,clipPath'
      })
    })
  })

  describe('fillScore', () => {
    test('sweeps once after the opening pause, then holds before resolving', () => {
      const track = document.createElement('span')

      fillScore([], vi.fn())(track)

      const [sweep, hold] = playedTimeline().state.tweens
      expect(sweep.position).toBeCloseTo(0.192)
      expect(sweep.vars).toMatchObject({ ratio: 1, ease: 'power2.out' })
      expect(sweep.vars.duration).toBeCloseTo(0.9216)
      expect(hold.vars.duration).toBeCloseTo(0.7)
      expect(hold.position).toBeUndefined()
    })

    test('fills one colour at a time, pausing briefly between colours', () => {
      const track = document.createElement('span')
      const crossings = scoreCrossings([1, 2, 1])

      fillScore(crossings, vi.fn())(track)

      const [first, second, third, hold] = playedTimeline().state.tweens
      expect(first.position).toBeCloseTo(0.192)
      expect(first.vars.ratio).toBeCloseTo(0.25)
      expect(first.vars.duration).toBeCloseTo(0.2304)
      expect(second.position).toBe('+=0.064')
      expect(second.vars.ratio).toBeCloseTo(0.75)
      expect(second.vars.duration).toBeCloseTo(0.4608)
      expect(third.position).toBe('+=0.064')
      expect(third.vars.ratio).toBe(1)
      expect(third.vars.duration).toBeCloseTo(0.2304)
      expect(hold.vars.duration).toBeCloseTo(0.7)
    })

    test('reveals the track from the left as the sweep advances', () => {
      const track = document.createElement('span')

      fillScore([], vi.fn())(track)
      sweepTo(playedTimeline().state.tweens[0], 0.25)

      expect(mockSet).toHaveBeenLastCalledWith(track, {
        clipPath: 'inset(0% 75% 0% 0% round 9999px)'
      })
    })

    test('crosses each card once, in order, as the sweep passes it', () => {
      const track = document.createElement('span')
      const onCross = vi.fn()
      const crossings = scoreCrossings([1, 2, 1])

      fillScore(crossings, onCross)(track)
      const [sweep] = playedTimeline().state.tweens

      sweepTo(sweep, 0.2)
      expect(onCross).not.toHaveBeenCalled()

      sweepTo(sweep, 0.5)
      sweepTo(sweep, 0.5)
      expect(onCross.mock.calls).toEqual([[0], [1]])

      sweepTo(sweep, 1)
      expect(onCross.mock.calls).toEqual([[0], [1], [1], [2]])
    })

    test('leaves the track transform in place for the morph and never promotes it', () => {
      const track = document.createElement('span')

      fillScore([], vi.fn())(track)
      playedTimeline().state.onComplete()

      expect(track.style.willChange).toBe('')
      expect(mockSet).not.toHaveBeenCalledWith(
        track,
        expect.objectContaining({ clearProps: expect.anything() })
      )
    })
  })

  describe('morphScore', () => {
    test('slides the dock home, settles the track width, and fades the plate and chrome in late', () => {
      const dock = document.createElement('div')
      const parts = scoreParts()

      morphScore(parts)(dock)

      const [slide, settle, fade] = playedTimeline().state.tweens
      expect(slide).toMatchObject({ target: dock, position: 0 })
      expect(slide.vars).toMatchObject({ y: 0, ease: 'payout-award-settle' })
      expect(slide.vars.duration).toBeCloseTo(0.352)
      expect(settle).toMatchObject({ target: parts.track, position: 0 })
      expect(settle.vars).toMatchObject({ x: 0, scaleX: 1, clearProps: 'transform,clipPath' })
      expect(settle.vars.duration).toBeCloseTo(0.352)
      expect(fade.target).toEqual([parts.plate, ...parts.chrome])
      expect(fade.vars).toMatchObject({
        opacity: 1,
        ease: 'payout-award-fade',
        clearProps: 'opacity'
      })
      expect(fade.vars.duration).toBeCloseTo(0.192)
      expect(fade.position).toBeCloseTo(0.192)
    })

    test('hands the dock back to its stylesheet once it lands', () => {
      const dock = document.createElement('div')

      morphScore(scoreParts())(dock)
      playedTimeline().state.onComplete()

      expect(mockSet).toHaveBeenCalledWith(dock, { clearProps: 'transform,opacity' })
    })
  })

  describe('popCount', () => {
    test('pops the count up to 1.35x and back to rest', () => {
      const count = document.createElement('span')

      popCount(count)

      const [rise, fall] = playedTimeline().state.tweens
      expect(rise.from).toEqual({ scale: 1 })
      expect(rise.to.scale).toBe(1.35)
      expect(rise.to.duration).toBeCloseTo(0.1152)
      expect(fall.vars.scale).toBe(1)
      expect(fall.vars.duration).toBeCloseTo(0.1728)
    })
  })

  describe('leave hooks', () => {
    test.each([
      ['heroLeave', heroLeave, 0.192],
      ['legendLeave', legendLeave, 0.16]
    ])(
      '%s fades out over %fs and reports done once it completes',
      async (_name, leave, duration) => {
        const el = document.createElement('div')
        const done = vi.fn()

        leave(el, done)

        const tl = playedTimeline()
        const [fade] = tl.state.tweens
        expect(fade.vars).toMatchObject({ opacity: 0, ease: 'payout-award-fade' })
        expect(fade.vars.duration).toBeCloseTo(duration)
        expect(done).not.toHaveBeenCalled()

        tl.state.onComplete()
        await vi.waitFor(() => expect(done).toHaveBeenCalledTimes(1))
      }
    )
  })

  describe('perf tier scaling', () => {
    test('a lean tier scales the opening pause, the sweep, and the hold', () => {
      tier.factors.duration = 0.5
      const track = document.createElement('span')

      fillScore([], vi.fn())(track)

      const [sweep, hold] = playedTimeline().state.tweens
      expect(sweep.position).toBeCloseTo(0.096)
      expect(sweep.vars.duration).toBeCloseTo(0.4608)
      expect(hold.vars.duration).toBeCloseTo(0.35)
    })

    test('a lean tier scales the pause between colours', () => {
      tier.factors.duration = 0.5
      const track = document.createElement('span')
      const crossings = scoreCrossings([1, 1])

      fillScore(crossings, vi.fn())(track)

      const [, second] = playedTimeline().state.tweens
      expect(second.position).toBe('+=0.032')
    })

    test('a lean tier scales the morph slide and its late fade', () => {
      tier.factors.duration = 0.5

      morphScore(scoreParts())(document.createElement('div'))

      const [slide, , fade] = playedTimeline().state.tweens
      expect(slide.vars.duration).toBeCloseTo(0.176)
      expect(fade.position).toBeCloseTo(0.096)
    })
  })
})

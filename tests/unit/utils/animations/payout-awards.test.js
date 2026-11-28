import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'

const { timelines, makeTimeline, mockSet } = vi.hoisted(() => {
  const timelines = []

  function makeTimeline() {
    const state = { calls: [], tweens: [], sets: [], killed: false, onComplete: null }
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
      set: (target, vars, position) => {
        state.sets.push({ target, vars, position })
        return tl
      },
      call: (fn, _params, position) => {
        state.calls.push({ fn, position })
        return tl
      },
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

  const mockSet = vi.fn()

  return { timelines, makeTimeline, mockSet }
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

import { gsap } from 'gsap'
import {
  cashAward,
  dealAward,
  peekAward,
  peekPose,
  hideFooter,
  liftAward,
  lowerStack,
  placeAward,
  pushBackAward,
  releaseAward,
  restingDepth,
  revealFooter,
  riseStack,
  stackPose,
  stackScale,
  swapAward
} from '@/utils/animations/payout-awards'

const STACK = { count: 3, peek: 30, stage: 400 }

function playedTimeline() {
  return timelines[timelines.length - 1]
}

function elapse(tl, until) {
  if (tl.state.killed) return

  tl.state.calls.filter((call) => call.position <= until).forEach((call) => call.fn())
}

describe('payout-awards', () => {
  beforeEach(() => {
    timelines.length = 0
    mockSet.mockClear()
    tier.factors.duration = 1
  })

  describe('stackScale and restingDepth', () => {
    test('stackScale shrinks 6% per depth', () => {
      expect(stackScale(0)).toBe(1)
      expect(stackScale(1)).toBeCloseTo(0.94)
      expect(stackScale(2)).toBeCloseTo(0.88)
    })

    test('restingDepth is zero for the last card and grows toward the first', () => {
      expect(restingDepth(2, 3)).toBe(0)
      expect(restingDepth(1, 3)).toBe(1)
      expect(restingDepth(0, 3)).toBe(2)
    })
  })

  describe('dealAward', () => {
    test.each([
      [0, 0],
      [1, 0.48],
      [2, 0.96]
    ])('card %i arrives at %f seconds', (index, arrive_at) => {
      const el = document.createElement('div')

      dealAward(index, STACK)(el)

      const tl = playedTimeline()
      const arrivals = tl.state.tweens.filter((tween) => tween.kind === 'fromTo')
      expect(arrivals).toHaveLength(2)
      expect(arrivals.map((tween) => tween.position)).toEqual([
        expect.closeTo(arrive_at, 5),
        expect.closeTo(arrive_at, 5)
      ])
    })

    test('the slide lands on the front-of-stack placement from below the stage', () => {
      const el = document.createElement('div')

      dealAward(0, STACK)(el)

      const [slide, fade] = playedTimeline().state.tweens
      const rest_depth = 2
      const front_scale = 1 / stackScale(rest_depth)
      expect(slide.from.y).toBe(rest_depth * 30 + 400 + 40)
      expect(slide.from.scale).toBeCloseTo(front_scale)
      expect(slide.to.y).toBe(rest_depth * 30)
      expect(slide.to.scale).toBeCloseTo(front_scale)
      expect(slide.to.duration).toBe(0.384)
      expect(fade.from).toEqual({ opacity: 0 })
      expect(fade.to.opacity).toBe(1)
      expect(fade.to.duration).toBe(0.192)
    })

    test('the last card arrives at depth zero with no scale correction', () => {
      const el = document.createElement('div')

      dealAward(2, STACK)(el)

      const [slide] = playedTimeline().state.tweens
      expect(slide.to.y).toBe(0)
      expect(slide.to.scale).toBe(1)
    })

    test('a deal adds only the arrival tweens, never push-backs', () => {
      const el = document.createElement('div')

      dealAward(0, STACK)(el)

      expect(playedTimeline().state.tweens.filter((tween) => tween.kind === 'to')).toHaveLength(0)
    })

    test('onAppear fires at the arrival time', () => {
      const el = document.createElement('div')
      const onAppear = vi.fn()

      dealAward(1, STACK, onAppear)(el)

      const tl = playedTimeline()
      const appear = tl.state.calls.find((call) => call.fn === onAppear)
      expect(appear.position).toBeCloseTo(0.48)

      elapse(tl, 0.4)
      expect(onAppear).not.toHaveBeenCalled()

      elapse(tl, 0.48)
      expect(onAppear).toHaveBeenCalledTimes(1)
    })

    test('onAppear does not fire when the motion is cancelled before the arrival', () => {
      const el = document.createElement('div')
      const onAppear = vi.fn()

      const handle = dealAward(1, STACK, onAppear)(el)
      handle.cancel()
      elapse(playedTimeline(), 5)

      expect(onAppear).not.toHaveBeenCalled()
    })

    test('the deal resolves when the timeline completes and is cleared of the element on its own', async () => {
      const el = document.createElement('div')

      const handle = dealAward(0, STACK)(el)
      playedTimeline().state.onComplete()

      await expect(handle.done).resolves.toBeUndefined()
      expect(mockSet).not.toHaveBeenCalledWith(el, { clearProps: 'transform,opacity' })
    })

    test('the deal has no arrive mark', async () => {
      const el = document.createElement('div')

      const handle = dealAward(0, STACK)(el)

      await expect(handle.mark('arrive')).rejects.toThrow()
    })
  })

  describe('cashAward', () => {
    test('drops the card off stage over 0.2s with no opacity fade', () => {
      const el = document.createElement('div')

      cashAward(0, 2, STACK)(el)

      const [drop] = playedTimeline().state.tweens
      expect(drop.vars.y).toBe(2 * 30 + 400 + 40)
      expect(drop.vars.duration).toBe(0.2)
      expect(drop.vars).not.toHaveProperty('opacity')
    })

    test('each card starts at its current depth times 0.02s', () => {
      const first = document.createElement('div')
      const last = document.createElement('div')

      cashAward(0, 2, STACK)(first)
      const first_drop = playedTimeline().state.tweens[0]
      cashAward(2, 0, STACK)(last)
      const last_drop = playedTimeline().state.tweens[0]

      expect(first_drop.position).toBeCloseTo(0.04)
      expect(last_drop.position).toBe(0)
    })

    test('the stagger follows the depth argument, not the dom index', () => {
      const el = document.createElement('div')

      cashAward(0, 0, STACK)(el)

      expect(playedTimeline().state.tweens[0].position).toBe(0)
    })

    test('the drop distance still follows the resting depth of the dom index', () => {
      const el = document.createElement('div')

      cashAward(0, 0, STACK)(el)

      expect(playedTimeline().state.tweens[0].vars.y).toBe(2 * 30 + 400 + 40)
    })
  })

  describe('stackPose', () => {
    test('the front depth of the last card is the identity pose', () => {
      expect(stackPose(2, 0, STACK)).toEqual({ y: 0, scale: 1 })
    })

    test('the front depth of an earlier card carries its scale correction', () => {
      const pose = stackPose(0, 0, STACK)

      expect(pose.y).toBe(2 * 30)
      expect(pose.scale).toBeCloseTo(1 / stackScale(2))
    })

    test('a deeper depth moves the card up by one peek and shrinks it per step', () => {
      const pose = stackPose(0, 1, STACK)

      expect(pose.y).toBe(1 * 30)
      expect(pose.scale).toBeCloseTo(stackScale(1) / stackScale(2))
    })
  })

  describe('settling helpers', () => {
    const POSE = { y: 30, scale: 0.94 }

    test('pushBackAward settles to the pose over 0.384s with the rest rotation and x cleared', () => {
      const el = document.createElement('div')

      pushBackAward(POSE)(el)

      const [tween] = playedTimeline().state.tweens
      expect(tween.target).toBe(el)
      expect(tween.vars).toMatchObject({
        y: 30,
        scale: 0.94,
        x: 0,
        rotation: 0,
        duration: 0.384,
        overwrite: 'auto'
      })
      expect(tween.position).toBe(0)
    })

    test('swapAward settles to the pose over 0.36s', () => {
      const el = document.createElement('div')

      swapAward(POSE)(el)

      const [tween] = playedTimeline().state.tweens
      expect(tween.vars).toMatchObject({ y: 30, scale: 0.94, x: 0, rotation: 0, duration: 0.36 })
    })

    test('peekAward moves only height and scale, over 0.25s', () => {
      const el = document.createElement('div')

      peekAward(POSE)(el)

      const [tween] = playedTimeline().state.tweens
      expect(tween.vars).toMatchObject({ y: 30, scale: 0.94, duration: 0.25, overwrite: 'auto' })
      expect(tween.vars).not.toHaveProperty('x')
      expect(tween.vars).not.toHaveProperty('rotation')
    })

    test('peekPose raises the pose by 8px and keeps its scale', () => {
      expect(peekPose(POSE)).toEqual({ y: 22, scale: 0.94 })
    })

    test('liftAward slides the card sideways by 62% of its width and tilts it', () => {
      const el = document.createElement('div')

      liftAward(200)(el)

      const [tween] = playedTimeline().state.tweens
      expect(tween.vars).toMatchObject({ x: 124, rotation: 6, duration: 0.15 })
    })

    test('liftAward leaves the element transform in place when it completes', () => {
      const el = document.createElement('div')

      liftAward(200)(el)
      playedTimeline().state.onComplete()

      expect(mockSet).not.toHaveBeenCalledWith(
        el,
        expect.objectContaining({ clearProps: 'transform' })
      )
    })

    test('placeAward snaps the element to the pose, upright and opaque', () => {
      const el = document.createElement('div')

      placeAward(el, POSE)

      expect(mockSet).toHaveBeenCalledWith(el, {
        y: 30,
        scale: 0.94,
        x: 0,
        rotation: 0,
        opacity: 1
      })
    })

    test('releaseAward clears the transform of a card at the identity pose', () => {
      const el = document.createElement('div')

      releaseAward(el, { y: 0, scale: 1 })

      expect(mockSet).toHaveBeenCalledWith(el, { clearProps: 'transform' })
    })

    test.each([[{ y: 30, scale: 1 }], [{ y: 0, scale: 0.94 }]])(
      'releaseAward keeps the transform of a card at pose %o',
      (pose) => {
        const el = document.createElement('div')

        releaseAward(el, pose)

        expect(mockSet).not.toHaveBeenCalled()
      }
    )

    test('releaseAward keeps the transform while the card is still tweening', () => {
      const el = document.createElement('div')
      gsap.isTweening.mockReturnValueOnce(true)

      releaseAward(el, { y: 0, scale: 1 })

      expect(mockSet).not.toHaveBeenCalled()
    })
  })

  describe('stack and footer helpers', () => {
    test('lowerStack offsets the stack down 49px', () => {
      const el = document.createElement('div')

      lowerStack(el)

      expect(mockSet).toHaveBeenCalledWith(el, { y: 49 })
    })

    test('riseStack settles the stack back to y 0', () => {
      const el = document.createElement('div')

      riseStack(el)

      const [rise] = playedTimeline().state.tweens
      expect(rise.vars.y).toBe(0)
      expect(rise.vars.duration).toBe(0.55)
    })

    test('hideFooter sets it down, transparent and hidden', () => {
      const el = document.createElement('div')

      hideFooter(el)

      expect(mockSet).toHaveBeenCalledWith(el, { y: 16, opacity: 0, visibility: 'hidden' })
    })

    test('revealFooter makes it visible, then settles y to 0 and opacity to 1 together', () => {
      const el = document.createElement('div')

      revealFooter()(el)

      const tl = playedTimeline()
      expect(tl.state.sets).toEqual([{ target: el, vars: { visibility: 'visible' }, position: 0 }])
      const [rise, fade] = tl.state.tweens
      expect(rise.vars.y).toBe(0)
      expect(rise.vars.duration).toBe(0.6)
      expect(fade.vars.opacity).toBe(1)
      expect(fade.vars.duration).toBe(0.3)
      expect(rise.position).toBe(0)
      expect(fade.position).toBe(0)
      expect(tl.state.calls).toEqual([])
    })

    test('revealFooter calls its entrance hook as the footer starts to enter', () => {
      const el = document.createElement('div')
      const onEnter = vi.fn()

      revealFooter(onEnter)(el)

      const tl = playedTimeline()
      expect(tl.state.calls).toEqual([{ fn: onEnter, position: 0 }])
    })
  })

  describe('perf tier scaling', () => {
    beforeEach(() => {
      tier.factors.duration = 0.5
    })

    test('a deal scales its arrival time and both arrival tweens by the tier', () => {
      const el = document.createElement('div')
      const onAppear = vi.fn()

      dealAward(1, STACK, onAppear)(el)

      const tl = playedTimeline()
      const [slide, fade] = tl.state.tweens
      expect(slide.position).toBeCloseTo(0.24)
      expect(slide.to.duration).toBeCloseTo(0.192)
      expect(fade.to.duration).toBeCloseTo(0.096)
      expect(tl.state.calls.find((call) => call.fn === onAppear).position).toBeCloseTo(0.24)
    })

    test('a cash drop scales its duration and its depth stagger by the tier', () => {
      const el = document.createElement('div')

      cashAward(0, 2, STACK)(el)

      const [drop] = playedTimeline().state.tweens
      expect(drop.vars.duration).toBeCloseTo(0.1)
      expect(drop.position).toBeCloseTo(0.02)
    })

    test.each([
      ['pushBackAward', () => pushBackAward({ y: 0, scale: 1 }), [0.192]],
      ['swapAward', () => swapAward({ y: 0, scale: 1 }), [0.18]],
      ['peekAward', () => peekAward({ y: 0, scale: 1 }), [0.125]],
      ['liftAward', () => liftAward(200), [0.075]],
      ['riseStack', () => riseStack, [0.275]],
      ['revealFooter', () => revealFooter(), [0.3, 0.15]]
    ])('%s scales its durations by the tier', (_name, build, durations) => {
      const el = document.createElement('div')

      build()(el)

      const tweens = playedTimeline().state.tweens
      expect(tweens.map((tween) => tween.vars.duration)).toEqual(
        durations.map((duration) => expect.closeTo(duration, 5))
      )
    })
  })
})

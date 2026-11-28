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

vi.mock('@/stores/motion', () => ({ useMotionStore: () => ({ factors: { duration: 1 } }) }))

import {
  cashAward,
  dealAward,
  hideFooter,
  lowerStack,
  restingDepth,
  revealFooter,
  riseStack,
  stackScale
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
      [0, 0.544],
      [1, 1.024],
      [2, 1.504]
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

    test('each earlier card is pushed back at every later card arrival', () => {
      const el = document.createElement('div')

      dealAward(0, STACK)(el)

      const pushes = playedTimeline().state.tweens.filter((tween) => tween.kind === 'to')
      expect(pushes).toHaveLength(2)
      expect(pushes[0].position).toBeCloseTo(1.024)
      expect(pushes[1].position).toBeCloseTo(1.504)

      const rest_depth = 2
      expect(pushes[0].vars.y).toBe((rest_depth - 1) * 30)
      expect(pushes[0].vars.scale).toBeCloseTo(stackScale(1) / stackScale(rest_depth))
      expect(pushes[1].vars.y).toBe((rest_depth - 2) * 30)
      expect(pushes[1].vars.scale).toBeCloseTo(stackScale(2) / stackScale(rest_depth))
      expect(pushes[0].vars.duration).toBe(0.384)
    })

    test('the last card has no push-backs', () => {
      const el = document.createElement('div')

      dealAward(2, STACK)(el)

      expect(playedTimeline().state.tweens.filter((tween) => tween.kind === 'to')).toHaveLength(0)
    })

    test('onAppear fires at the arrival time', () => {
      const el = document.createElement('div')
      const onAppear = vi.fn()

      dealAward(1, STACK, onAppear)(el)

      const tl = playedTimeline()
      const appear = tl.state.calls.find((call) => call.fn === onAppear)
      expect(appear.position).toBeCloseTo(1.024)

      elapse(tl, 1.0)
      expect(onAppear).not.toHaveBeenCalled()

      elapse(tl, 1.024)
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

    test('the arrival mark resolves when the timeline completes', async () => {
      const el = document.createElement('div')

      const handle = dealAward(0, STACK)(el)
      playedTimeline().state.onComplete()

      await expect(handle.mark('arrive')).resolves.toBeUndefined()
      await expect(handle.done).resolves.toBeUndefined()
    })
  })

  describe('cashAward', () => {
    test('drops the card off stage over 0.2s with no opacity fade', () => {
      const el = document.createElement('div')

      cashAward(0, STACK)(el)

      const [drop] = playedTimeline().state.tweens
      expect(drop.vars.y).toBe(2 * 30 + 400 + 40)
      expect(drop.vars.duration).toBe(0.2)
      expect(drop.vars).not.toHaveProperty('opacity')
    })

    test('each card starts at its resting depth times 0.02s', () => {
      const first = document.createElement('div')
      const last = document.createElement('div')

      cashAward(0, STACK)(first)
      const first_drop = playedTimeline().state.tweens[0]
      cashAward(2, STACK)(last)
      const last_drop = playedTimeline().state.tweens[0]

      expect(first_drop.position).toBeCloseTo(0.04)
      expect(last_drop.position).toBe(0)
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

      revealFooter(el)

      const tl = playedTimeline()
      expect(tl.state.sets).toEqual([{ target: el, vars: { visibility: 'visible' }, position: 0 }])
      const [rise, fade] = tl.state.tweens
      expect(rise.vars.y).toBe(0)
      expect(rise.vars.duration).toBe(0.6)
      expect(fade.vars.opacity).toBe(1)
      expect(fade.vars.duration).toBe(0.3)
      expect(rise.position).toBe(0)
      expect(fade.position).toBe(0)
    })
  })
})

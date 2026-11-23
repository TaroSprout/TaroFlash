import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'

const { timelines, makeTimeline } = vi.hoisted(() => {
  const timelines = []
  function makeTimeline() {
    const state = { onComplete: null, fromTo: [], to: [] }
    const tl = {
      to: (...args) => {
        state.to.push(args)
        return tl
      },
      fromTo: (...args) => {
        state.fromTo.push(args)
        return tl
      },
      call: () => tl,
      eventCallback: (_name, cb) => {
        state.onComplete = cb
        return tl
      },
      play: () => tl,
      progress: () => tl,
      kill: () => tl,
      state
    }
    timelines.push(tl)
    return tl
  }
  return { timelines, makeTimeline }
})

vi.mock('gsap', () => ({
  gsap: { set: vi.fn(), to: vi.fn(), timeline: () => makeTimeline(), isTweening: () => false }
}))

vi.mock('@/stores/motion', () => ({
  useMotionStore: () => ({ factors: { duration: 1 } })
}))

import { popoverFade, popoverPopIn, popoverPopOut } from '@/utils/animations/popover'

beforeEach(() => {
  timelines.length = 0
})

describe('popoverFade', () => {
  test('tweens opacity between the given values over the given milliseconds', () => {
    popoverFade(document.createElement('div'), 0, 1, 250)

    const [, from, to] = timelines[0].state.fromTo[0]
    expect(from).toEqual({ opacity: 0 })
    expect(to).toMatchObject({ opacity: 1, duration: 0.25 })
  })

  test('a fade out runs from 1 to 0', () => {
    popoverFade(document.createElement('div'), 1, 0, 100)

    const [, from, to] = timelines[0].state.fromTo[0]
    expect(from).toEqual({ opacity: 1 })
    expect(to).toMatchObject({ opacity: 0 })
  })

  test('done resolves when the timeline completes', async () => {
    const handle = popoverFade(document.createElement('div'), 0, 1, 100)
    const spy = vi.fn()
    void handle.done.then(spy)

    timelines[0].state.onComplete()
    await Promise.resolve()
    await Promise.resolve()

    expect(spy).toHaveBeenCalledTimes(1)
  })
})

describe('popoverPopIn', () => {
  test('fades opacity up and scales the pop variable from below 1 to 1', () => {
    const el = document.createElement('div')

    popoverPopIn(el)

    const [fade, scale] = timelines[0].state.fromTo
    expect(fade[1]).toEqual({ opacity: 0 })
    expect(fade[2]).toMatchObject({ opacity: 1 })
    expect(scale[1]['--popover-pop']).toBeLessThan(1)
    expect(scale[2]).toMatchObject({ '--popover-pop': 1 })
  })

  test('binds the element scale to the pop variable', () => {
    const el = document.createElement('div')

    popoverPopIn(el)

    expect(el.style.scale).toBe('var(--popover-pop, 1)')
  })
})

describe('popoverPopOut', () => {
  test('fades out and shrinks the pop variable below 1', () => {
    const el = document.createElement('div')

    popoverPopOut(el)

    const [, to] = timelines[0].state.to[0]
    expect(to.opacity).toBe(0)
    expect(to['--popover-pop']).toBeLessThan(1)
    expect(el.style.scale).toBe('var(--popover-pop, 1)')
  })
})

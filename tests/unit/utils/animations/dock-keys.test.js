import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'

const { mockPin, runs, order, mockTo, mockFromTo } = vi.hoisted(() => {
  const runs = []
  const order = []

  function record(el, from, to) {
    order.push('run')
    runs.push({ el, from, to })
    return { then: (cb) => Promise.resolve().then(cb), eventCallback: () => {} }
  }

  return {
    mockPin: vi.fn(),
    runs,
    order,
    mockTo: vi.fn((el, to) => record(el, undefined, to)),
    mockFromTo: vi.fn((el, from, to) => record(el, from, to))
  }
})

vi.mock('gsap', () => ({
  gsap: { to: mockTo, fromTo: mockFromTo, isTweening: () => false }
}))

vi.mock('@/utils/animations/pin-out-of-flow', () => ({
  pinOutOfFlow: (...args) => {
    order.push('pin')
    return mockPin(...args)
  }
}))

import { dockKeyFadeIn, dockKeyFadeOut } from '@/utils/animations/dock-keys'

beforeEach(() => {
  runs.length = 0
  order.length = 0
  mockPin.mockClear()
})

describe('dock key fades', () => {
  test('fading in runs the fade-in on the key and then signals done', async () => {
    const el = document.createElement('div')
    const done = vi.fn()

    dockKeyFadeIn(el, done)
    expect(done).not.toHaveBeenCalled()
    await flushPromises()

    expect(runs.at(-1).el).toBe(el)
    expect(runs.at(-1).from).toEqual({ opacity: 0 })
    expect(runs.at(-1).to).toMatchObject({ opacity: 1 })
    expect(done).toHaveBeenCalledOnce()
  })

  test('fading out makes the key inert and freezes it out of flow before the fade', async () => {
    const el = document.createElement('div')
    const done = vi.fn()

    dockKeyFadeOut(el, done)
    await flushPromises()

    expect(el.inert).toBe(true)
    expect(mockPin).toHaveBeenCalledExactlyOnceWith(el, { freeze: true })
    expect(order).toEqual(['pin', 'run'])
    expect(runs.at(-1).el).toBe(el)
    expect(runs.at(-1).to).toMatchObject({ opacity: 0 })
    expect(done).toHaveBeenCalledOnce()
  })

  test('the fade in returns the key to its resting style, the fade out keeps its landed opacity', () => {
    dockKeyFadeIn(document.createElement('div'), vi.fn())
    dockKeyFadeOut(document.createElement('div'), vi.fn())

    const [fade_in, fade_out] = runs
    expect(fade_in.to.clearProps).toBe('transform,opacity')
    expect(fade_out.to).not.toHaveProperty('clearProps')
  })
})

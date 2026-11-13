import { describe, test, expect, vi } from 'vite-plus/test'

const { mockPin, runs, specs, order } = vi.hoisted(() => ({
  mockPin: vi.fn(),
  order: [],
  runs: [],
  specs: []
}))

vi.mock('@/utils/motion/driver', () => ({
  defineMotion: (spec) => {
    specs.push(spec)
    return (el) => {
      order.push('run')
      runs.push({ spec, el })
      return { done: Promise.resolve() }
    }
  }
}))

vi.mock('@/utils/animations/pin-out-of-flow', () => ({
  pinOutOfFlow: (...args) => {
    order.push('pin')
    return mockPin(...args)
  }
}))

import { dockKeyFadeIn, dockKeyFadeOut } from '@/utils/animations/dock-keys'

describe('dock key fades', () => {
  test('fading in runs the fade-in motion on the key and then signals done', async () => {
    const el = document.createElement('div')
    const done = vi.fn()

    dockKeyFadeIn(el, done)
    expect(done).not.toHaveBeenCalled()
    await Promise.resolve()

    expect(runs.at(-1).el).toBe(el)
    expect(runs.at(-1).spec.from).toEqual({ opacity: 0 })
    expect(runs.at(-1).spec.to).toEqual({ opacity: 1 })
    expect(done).toHaveBeenCalledOnce()
  })

  test('fading out makes the key inert and freezes it out of flow before the motion', async () => {
    const el = document.createElement('div')
    const done = vi.fn()
    order.length = 0

    dockKeyFadeOut(el, done)
    await Promise.resolve()

    expect(el.inert).toBe(true)
    expect(mockPin).toHaveBeenCalledExactlyOnceWith(el, { freeze: true })
    expect(order).toEqual(['pin', 'run'])
    expect(runs.at(-1).el).toBe(el)
    expect(runs.at(-1).spec.to).toEqual({ opacity: 0 })
    expect(done).toHaveBeenCalledOnce()
  })

  test('declares a fade in that returns the key to its resting style and a fade out that snaps complete on interrupt', () => {
    const [fade_in, fade_out] = specs

    expect(fade_in.clearOnComplete).toBe(true)
    expect(fade_out.interrupt).toBe('snap-complete')
  })
})

import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'

const { calls, mockTo, mockFromTo } = vi.hoisted(() => {
  const calls = { to: [], fromTo: [] }
  return {
    calls,
    mockTo: vi.fn((...args) => calls.to.push(args)),
    mockFromTo: vi.fn((...args) => calls.fromTo.push(args))
  }
})

vi.mock('gsap', () => ({
  gsap: {
    to: mockTo,
    fromTo: mockFromTo,
    timeline: () => {
      const timeline = {
        fromTo: (...args) => {
          calls.fromTo.push(args)
          return timeline
        }
      }
      return timeline
    }
  }
}))

import { popoverFade, popoverPopIn, popoverPopOut } from '@/utils/animations/popover'

beforeEach(() => {
  calls.to.length = 0
  calls.fromTo.length = 0
})

describe('popoverFade', () => {
  test('tweens opacity between the given values over the given milliseconds', () => {
    popoverFade(document.createElement('div'), 0, 1, 250)

    const [, from, to] = calls.fromTo[0]
    expect(from).toEqual({ opacity: 0 })
    expect(to).toMatchObject({ opacity: 1, duration: 0.25 })
  })

  test('a fade out runs from 1 to 0', () => {
    popoverFade(document.createElement('div'), 1, 0, 100)

    const [, from, to] = calls.fromTo[0]
    expect(from).toEqual({ opacity: 1 })
    expect(to).toMatchObject({ opacity: 0 })
  })
})

describe('popoverPopIn', () => {
  test('fades opacity up and scales the pop variable from below 1 to 1', () => {
    const el = document.createElement('div')

    popoverPopIn(el)

    const [fade, scale] = calls.fromTo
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

    const [, to] = calls.to[0]
    expect(to.opacity).toBe(0)
    expect(to['--popover-pop']).toBeLessThan(1)
    expect(el.style.scale).toBe('var(--popover-pop, 1)')
  })
})

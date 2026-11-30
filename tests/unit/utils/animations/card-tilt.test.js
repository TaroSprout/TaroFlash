import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'

const gsapMock = vi.hoisted(() => ({ to: vi.fn((target, vars) => ({ target, vars })) }))

vi.mock('gsap', () => ({ gsap: gsapMock }))

import { tiltCard, untiltCard } from '@/utils/animations/card-tilt'

let el

beforeEach(() => {
  el = document.createElement('div')
  vi.clearAllMocks()
})

describe('card-tilt', () => {
  test('tilts toward the pointer, eased rather than snapped', () => {
    const { target, vars } = tiltCard(el, 1, 0)

    expect(target).toBe(el)
    expect(vars.rotationX).toBeGreaterThan(0)
    expect(vars.rotationY).toBeGreaterThan(0)
    expect(vars.ease).toBe('out')
    expect(vars.duration).toBeGreaterThan(0.06)
  })

  test('a centred pointer holds the card flat', () => {
    const { vars } = tiltCard(el, 0.5, 0.5)

    expect(vars.rotationX).toBe(0)
    expect(vars.rotationY).toBe(0)
  })

  test('publishes how far the card leans toward the pointer', () => {
    const { vars } = tiltCard(el, 1, 0.25)

    expect(vars['--card-lean-x']).toBe(1)
    expect(vars['--card-lean-y']).toBe(-0.5)
  })

  test('settling returns the card flat and hands its transform back', () => {
    const { vars } = untiltCard(el)

    expect(vars.rotationX).toBe(0)
    expect(vars.rotationY).toBe(0)
    expect(vars['--card-lean-x']).toBe(0)
    expect(vars['--card-lean-y']).toBe(0)
    expect(vars.clearProps).toBe('transform,--card-lean-x,--card-lean-y')
  })
})

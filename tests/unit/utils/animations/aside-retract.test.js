import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { sizedEl } from '@tests/helpers/sized-el'

const { mockSet, mockTimeline, state } = vi.hoisted(() => {
  const state = { vars: null, tweens: [] }
  return {
    state,
    mockSet: vi.fn(),
    mockTimeline: vi.fn((vars) => {
      state.vars = vars
      const tl = {
        to: vi.fn((el, opts, position) => {
          state.tweens.push({ el, opts, position })
          return tl
        })
      }
      return tl
    })
  }
})

vi.mock('gsap', () => ({
  gsap: { set: mockSet, timeline: mockTimeline }
}))

import { retractAside, restoreAside, snapAside } from '@/utils/animations/aside-retract'

beforeEach(() => {
  vi.clearAllMocks()
  state.vars = null
  state.tweens = []
})

describe('retractAside — slides out and fades, then leaves the layout', () => {
  test('tweens x to its own width over 0.2s and fades to 0 over the first 0.1s, both from t=0', () => {
    const el = sizedEl(120, 'offsetWidth')
    retractAside(el)

    expect(state.tweens).toHaveLength(2)
    expect(state.tweens[0]).toMatchObject({ el, opts: { x: 120, duration: 0.2 }, position: 0 })
    expect(state.tweens[1]).toMatchObject({
      el,
      opts: { autoAlpha: 0, duration: 0.1 },
      position: 0
    })
  })

  test('does not hide the element before the timeline completes', () => {
    retractAside(sizedEl(120, 'offsetWidth'))

    expect(mockSet).not.toHaveBeenCalled()
  })

  test('sets display none on complete and only then resolves', async () => {
    const el = sizedEl(80, 'offsetWidth')

    let resolved = false
    retractAside(el).then(() => (resolved = true))
    await Promise.resolve()
    expect(resolved).toBe(false)

    state.vars.onComplete()
    await Promise.resolve()
    expect(mockSet).toHaveBeenCalledWith(el, { display: 'none' })
    expect(resolved).toBe(true)
  })

  test('never tweens a margin', () => {
    retractAside(sizedEl(120, 'offsetWidth'))

    for (const { opts } of state.tweens) {
      expect(opts).not.toHaveProperty('marginRight')
    }
  })
})

describe('restoreAside — reclaims the column first, then slides and fades back in', () => {
  test('clears display immediately, before any tween', () => {
    const el = sizedEl(100, 'offsetWidth')
    restoreAside(el)

    expect(mockSet).toHaveBeenCalledWith(el, { clearProps: 'display' })
    expect(state.tweens.length).toBeGreaterThan(0)
  })

  test('tweens x to 0 over 0.2s from t=0 and fades to 1 over the last 0.1s', () => {
    const el = sizedEl(100, 'offsetWidth')
    restoreAside(el)

    expect(state.tweens[0]).toMatchObject({ el, opts: { x: 0, duration: 0.2 }, position: 0 })
    expect(state.tweens[1]).toMatchObject({
      el,
      opts: { autoAlpha: 1, duration: 0.1 },
      position: 0.1
    })
  })

  test('clears transform, visibility and opacity on complete and only then resolves', async () => {
    const el = sizedEl(60, 'offsetWidth')

    let resolved = false
    restoreAside(el).then(() => (resolved = true))
    await Promise.resolve()
    expect(resolved).toBe(false)
    expect(mockSet).not.toHaveBeenCalledWith(el, {
      clearProps: 'transform,visibility,opacity'
    })

    state.vars.onComplete()
    await Promise.resolve()
    expect(mockSet).toHaveBeenCalledWith(el, { clearProps: 'transform,visibility,opacity' })
    expect(resolved).toBe(true)
  })
})

describe('snapAside — jumps straight to a pose with no animation', () => {
  test('retracted=true offsets by its width, hides it, and drops it from layout', () => {
    const el = sizedEl(90, 'offsetWidth')
    snapAside(el, true)

    expect(mockSet).toHaveBeenCalledWith(el, { x: 90, autoAlpha: 0, display: 'none' })
    expect(mockTimeline).not.toHaveBeenCalled()
  })

  test('retracted=false clears every prop this module sets, display included', () => {
    const el = sizedEl(90, 'offsetWidth')
    snapAside(el, false)

    expect(mockSet).toHaveBeenCalledWith(el, {
      clearProps: 'transform,visibility,opacity,display'
    })
  })
})

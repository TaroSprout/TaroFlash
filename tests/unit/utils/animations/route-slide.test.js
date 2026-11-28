import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'
import { ref } from 'vue'
import { flushPromises } from '@vue/test-utils'

const { tweens, mockSet, mockTo, mockFromTo } = vi.hoisted(() => {
  const tweens = []
  function record(kind, target, from, vars) {
    const tween = {
      kind,
      target,
      from,
      vars,
      eventCallback: () => tween,
      then: (cb) => Promise.resolve().then(() => cb?.()),
      progress: () => 1,
      kill: () => tween
    }
    tweens.push(tween)
    return tween
  }
  const mockSet = vi.fn((target, vars) => {
    for (const [key, value] of Object.entries(vars)) {
      target.style[key] = typeof value === 'number' ? `${value}px` : value
    }
  })
  return {
    tweens,
    mockSet,
    mockTo: vi.fn((target, vars) => record('to', target, undefined, vars)),
    mockFromTo: vi.fn((target, from, vars) => record('fromTo', target, from, vars))
  }
})

vi.mock('gsap', () => ({ gsap: { to: mockTo, fromTo: mockFromTo, set: mockSet } }))

import { routeSlide } from '@/utils/animations/route-slide'

function build({ dashboard = false, initial = false } = {}) {
  const going_to_dashboard = ref(dashboard)
  const is_initial = ref(initial)
  const animation_done = ref(false)
  const slide = routeSlide({ going_to_dashboard, is_initial, animation_done })
  return { ...slide, going_to_dashboard, is_initial, animation_done }
}

const el = () => document.createElement('div')

beforeEach(() => {
  vi.clearAllMocks()
  tweens.length = 0
})

describe('routeSlide — a leave followed by an enter plays the slide', () => {
  test('the leave pins its node out of flow and slides it off', () => {
    const { onLeave } = build()
    const node = el()

    onLeave(node, vi.fn())

    expect(node.style.position).toBe('absolute')
    expect(tweens[0].kind).toBe('to')
  })

  test('the paired enter runs a fromTo slide', () => {
    const { onLeave, onEnter } = build()

    onLeave(el(), vi.fn())
    onEnter(el(), vi.fn())

    expect(tweens).toHaveLength(2)
    expect(tweens[1].kind).toBe('fromTo')
  })

  test('the enter sets animation_done true once the timeline completes', async () => {
    const { onLeave, onEnter, animation_done } = build()

    onLeave(el(), vi.fn())
    onEnter(el(), vi.fn())
    await flushPromises()

    expect(animation_done.value).toBe(true)
  })
})

describe('routeSlide — enter with no preceding leave', () => {
  test('skips the animation and calls done immediately', () => {
    const { onEnter } = build()
    const done = vi.fn()

    onEnter(el(), done)

    expect(done).toHaveBeenCalledOnce()
    expect(tweens).toHaveLength(0)
  })

  test('sets animation_done true synchronously when skipping', () => {
    const { onEnter, animation_done } = build()

    onEnter(el(), vi.fn())

    expect(animation_done.value).toBe(true)
  })
})

describe('routeSlide — is_initial', () => {
  test('skips the enter animation on the first paint', () => {
    const { onEnter, animation_done } = build({ initial: true })
    const done = vi.fn()

    onEnter(el(), done)

    expect(done).toHaveBeenCalledOnce()
    expect(tweens).toHaveLength(0)
    expect(animation_done.value).toBe(true)
  })

  test('skips even when a leave happened to fire first', () => {
    const { onLeave, onEnter } = build({ initial: true })

    onLeave(el(), vi.fn())
    const leave_tweens = tweens.length
    onEnter(el(), vi.fn())

    expect(tweens).toHaveLength(leave_tweens)
  })
})

describe('routeSlide — direction', () => {
  test('leave slides off to the right (+100) heading to the dashboard', () => {
    const { onLeave } = build({ dashboard: true })

    onLeave(el(), vi.fn())

    const { vars } = tweens[0]
    expect(vars).toMatchObject({ xPercent: 100 })
  })

  test('leave slides off to the left (-100) heading away from the dashboard', () => {
    const { onLeave } = build({ dashboard: false })

    onLeave(el(), vi.fn())

    const { vars } = tweens[0]
    expect(vars).toMatchObject({ xPercent: -100 })
  })

  test('enter slides in from the left (-100) heading to the dashboard', () => {
    const { onLeave, onEnter } = build({ dashboard: true })

    onLeave(el(), vi.fn())
    onEnter(el(), vi.fn())

    const { from } = tweens[1]
    expect(from).toEqual({ xPercent: -100 })
  })

  test('enter slides in from the right (+100) heading away from the dashboard', () => {
    const { onLeave, onEnter } = build({ dashboard: false })

    onLeave(el(), vi.fn())
    onEnter(el(), vi.fn())

    const { from } = tweens[1]
    expect(from).toEqual({ xPercent: 100 })
  })
})

describe('routeSlide — per-instance reset', () => {
  test('a second enter with no fresh leave skips', () => {
    const { onLeave, onEnter } = build()

    onLeave(el(), vi.fn())
    onEnter(el(), vi.fn())
    const after_first = tweens.length

    onEnter(el(), vi.fn())

    expect(tweens).toHaveLength(after_first)
  })

  test('an interrupted leave that never paired still lets the next real enter slide', () => {
    const { onLeave, onEnter } = build()

    onLeave(el(), vi.fn()) // first navigation leaves but is interrupted before its enter runs
    onLeave(el(), vi.fn()) // second navigation leaves too, then its enter arrives
    const before_enter = tweens.length
    onEnter(el(), vi.fn())

    expect(tweens.length).toBe(before_enter + 1)
    expect(tweens.at(-1).kind).toBe('fromTo')
  })
})

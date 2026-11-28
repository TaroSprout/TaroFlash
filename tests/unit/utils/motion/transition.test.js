import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { gsap } from 'gsap'
import { flushPromises } from '@vue/test-utils'
import { motionTransition } from '@/utils/motion/transition'

let enter_tweens
let leave_tweens
let enter
let leave

beforeEach(() => {
  enter_tweens = []
  leave_tweens = []
  enter = vi.fn((el) => {
    const tween = gsap.fromTo(el, { x: 40 }, { x: 0, duration: 1 })
    enter_tweens.push(tween)
    return tween
  })
  leave = vi.fn((el) => {
    const tween = gsap.to(el, { x: 40, duration: 1 })
    leave_tweens.push(tween)
    return tween
  })
})

describe('motionTransition', () => {
  test('onEnter plays the enter motion on the element and calls done once it completes', async () => {
    const { onEnter } = motionTransition(enter, leave)
    const el = document.createElement('div')
    const done = vi.fn()

    onEnter(el, done)

    expect(enter).toHaveBeenCalledWith(el)
    await flushPromises()
    expect(done).not.toHaveBeenCalled()

    enter_tweens[0].progress(1)
    await flushPromises()

    expect(done).toHaveBeenCalledOnce()
    expect(done).toHaveBeenCalledWith()
  })

  test('onLeave plays the leave motion on the element and calls done once it completes', async () => {
    const { onLeave } = motionTransition(enter, leave)
    const el = document.createElement('div')
    const done = vi.fn()

    onLeave(el, done)

    expect(leave).toHaveBeenCalledWith(el)

    leave_tweens[0].progress(1)
    await flushPromises()

    expect(done).toHaveBeenCalledOnce()
  })

  test('re-invoking a motion on the same element kills the in-flight one, still calling its done', async () => {
    const { onEnter } = motionTransition(enter, leave)
    const el = document.createElement('div')
    const first_done = vi.fn()

    onEnter(el, first_done)
    onEnter(el, vi.fn())
    await flushPromises()

    expect(enter).toHaveBeenCalledTimes(2)
    expect(first_done).toHaveBeenCalledOnce()
  })

  test('an interrupted motion hands the element back to its stylesheet', () => {
    const { onEnter, onLeave } = motionTransition(enter, leave)
    const el = document.createElement('div')
    el.style.opacity = '0.5'

    onEnter(el, vi.fn())
    onLeave(el, vi.fn())

    expect(el.style.opacity).toBe('')
    expect(leave).toHaveBeenCalledWith(el)
  })

  test('a fresh element is unaffected by another element already in flight', async () => {
    const { onEnter } = motionTransition(enter, leave)
    const first = document.createElement('div')
    const second = document.createElement('div')
    const first_done = vi.fn()

    onEnter(first, first_done)
    onEnter(second, vi.fn())
    await flushPromises()

    expect(first_done).not.toHaveBeenCalled()
  })
})

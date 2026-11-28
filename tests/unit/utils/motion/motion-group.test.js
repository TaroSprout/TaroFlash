import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { gsap } from 'gsap'
import { flushPromises } from '@vue/test-utils'
import { createMotionGroup } from '@/utils/motion/motion-group'

afterEach(() => {
  gsap.globalTimeline.clear()
})

function tweenOn(el) {
  return gsap.to(el, { x: 10, duration: 1 })
}

describe('createMotionGroup', () => {
  test('drain waits for every tracked animation, including ones joined mid-drain', async () => {
    const group = createMotionGroup()
    const first_el = document.createElement('div')
    const late_el = document.createElement('div')
    const first = tweenOn(first_el)
    const drained = vi.fn()

    group.track(first_el, first)
    void group.drain().then(drained)

    const late = tweenOn(late_el)
    group.track(late_el, late)
    first.progress(1)
    await flushPromises()
    expect(drained).not.toHaveBeenCalled()

    late.progress(1)
    await flushPromises()

    expect(drained).toHaveBeenCalledOnce()
  })

  test('handBackAll stops every running animation and settles its promise', async () => {
    const group = createMotionGroup()
    const el = document.createElement('div')
    const tween = tweenOn(el)
    tween.progress(0.5)
    const settled = vi.fn()

    void group.track(el, tween).then(settled)
    group.handBackAll()
    await flushPromises()

    expect(settled).toHaveBeenCalledOnce()
    expect(el.style.transform).toBe('')
  })

  test('reset forgets tracked animations without stopping them', async () => {
    const group = createMotionGroup()
    const el = document.createElement('div')
    const tween = tweenOn(el)
    const drained = vi.fn()

    group.track(el, tween)
    group.reset()
    void group.drain().then(drained)
    await flushPromises()

    expect(drained).toHaveBeenCalledOnce()
  })
})

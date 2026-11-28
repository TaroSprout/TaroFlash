import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { gsap } from 'gsap'
import { flushPromises } from '@vue/test-utils'
import { handBack, settled } from '@/utils/motion/interrupt'

afterEach(() => {
  gsap.globalTimeline.clear()
})

describe('settled', () => {
  test('resolves once the animation completes', async () => {
    const el = document.createElement('div')
    const tween = gsap.to(el, { x: 10, duration: 1 })
    const resolved = vi.fn()

    void settled(tween).then(resolved)
    await flushPromises()
    expect(resolved).not.toHaveBeenCalled()

    tween.progress(1)
    await flushPromises()

    expect(resolved).toHaveBeenCalledOnce()
  })

  test('hands every caller the same promise, so a second await still resolves', async () => {
    const el = document.createElement('div')
    const tween = gsap.to(el, { x: 10, duration: 1 })
    const first = vi.fn()
    const second = vi.fn()

    const a = settled(tween)
    const b = settled(tween)
    void a.then(first)
    void b.then(second)
    tween.progress(1)
    await flushPromises()

    expect(b).toBe(a)
    expect(first).toHaveBeenCalledOnce()
    expect(second).toHaveBeenCalledOnce()
  })

  test('resolves when the animation is killed mid-flight', async () => {
    const el = document.createElement('div')
    const tween = gsap.to(el, { x: 10, duration: 1 })
    const resolved = vi.fn()

    void settled(tween).then(resolved)
    tween.kill()
    await flushPromises()

    expect(resolved).toHaveBeenCalledOnce()
  })

  test("resolves when another tween's auto overwrite takes every property it animates", async () => {
    const el = document.createElement('div')
    const tween = gsap.to(el, { x: 10, duration: 1 })
    const resolved = vi.fn()

    void settled(tween).then(resolved)
    tween.progress(0.5)

    const overwriter = gsap.to(el, { x: 0, duration: 1, overwrite: 'auto' })
    overwriter.progress(0.1)
    await flushPromises()

    expect(resolved).toHaveBeenCalledOnce()
  })
})

describe('handBack', () => {
  test('kills a running animation and clears the inline transform and opacity', () => {
    const el = document.createElement('div')
    const interrupted = vi.fn()
    const tween = gsap.to(el, { x: 10, opacity: 0.5, duration: 1, onInterrupt: interrupted })
    tween.progress(0.5)

    handBack(tween, el)

    expect(interrupted).toHaveBeenCalledOnce()
    expect(el.style.transform).toBe('')
    expect(el.style.opacity).toBe('')
  })

  test('leaves a finished animation and its landed styles alone', () => {
    const el = document.createElement('div')
    const tween = gsap.to(el, { opacity: 0.5, duration: 1 })
    tween.progress(1)

    handBack(tween, el)

    expect(el.style.opacity).toBe('0.5')
  })
})

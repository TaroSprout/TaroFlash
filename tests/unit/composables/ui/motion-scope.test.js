import { describe, test, expect, afterEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { effectScope } from 'vue'
import { gsap } from 'gsap'
import { useMotionScope } from '@/composables/ui/motion-scope'

afterEach(() => {
  gsap.globalTimeline.clear()
})

describe('useMotionScope', () => {
  test('add runs the builder and returns what it built', () => {
    const scope = effectScope()
    const el = document.createElement('div')

    const tween = scope.run(() => useMotionScope().add(() => gsap.to(el, { x: 10, duration: 1 })))

    expect(tween.targets()).toEqual([el])
    scope.stop()
  })

  test('disposing the scope reverts every animation added to it', () => {
    const scope = effectScope()
    const el = document.createElement('div')
    let tween

    scope.run(() => {
      const motion = useMotionScope()
      tween = motion.add(() => gsap.to(el, { x: 10, duration: 1 }))
    })
    tween.progress(0.5)
    expect(el.style.transform).not.toBe('')

    scope.stop()

    expect(el.style.transform).toBe('')
  })

  test('an animation that settled is dropped, so disposing leaves its landed styles alone', async () => {
    const scope = effectScope()
    const el = document.createElement('div')
    let tween

    scope.run(() => {
      const motion = useMotionScope()
      tween = motion.add(() => gsap.to(el, { opacity: 0.5, duration: 1 }))
    })
    tween.progress(1)
    await flushPromises()

    scope.stop()

    expect(el.style.opacity).toBe('0.5')
  })

  test('only the animations still running are reverted on dispose', async () => {
    const scope = effectScope()
    const settled_el = document.createElement('div')
    const running_el = document.createElement('div')
    let first
    let second

    scope.run(() => {
      const motion = useMotionScope()
      first = motion.add(() => gsap.to(settled_el, { opacity: 0.5, duration: 1 }))
      second = motion.add(() => gsap.to(running_el, { opacity: 0.5, duration: 1 }))
    })
    first.progress(1)
    second.progress(0.5)
    await flushPromises()

    scope.stop()

    expect(settled_el.style.opacity).toBe('0.5')
    expect(running_el.style.opacity).toBe('')
  })
})

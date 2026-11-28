import { describe, test, expect, afterEach } from 'vite-plus/test'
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
})

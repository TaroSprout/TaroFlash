import { describe, test, expect, vi, afterEach } from 'vite-plus/test'
import { gsap } from 'gsap'
import { flushPromises } from '@vue/test-utils'
import { toolbarSwap } from '@/utils/animations/toolbar-swap'

afterEach(() => {
  gsap.globalTimeline.clear()
})

function finish(el) {
  for (const tween of gsap.getTweensOf(el)) tween.progress(1)
}

describe('toolbarSwap', () => {
  describe('onEnter', () => {
    test('crossfades in from opacity 0 to 1', () => {
      const el = document.createElement('div')

      toolbarSwap.onEnter(el, vi.fn())

      const [tween] = gsap.getTweensOf(el)
      expect(tween.vars.startAt).toMatchObject({ opacity: 0 })
      expect(tween.vars).toMatchObject({ opacity: 1 })
    })

    test('calls done once the fade completes', async () => {
      const el = document.createElement('div')
      const done = vi.fn()

      toolbarSwap.onEnter(el, done)
      await flushPromises()
      expect(done).not.toHaveBeenCalled()

      finish(el)
      await flushPromises()

      expect(done).toHaveBeenCalledOnce()
    })
  })

  describe('onLeave', () => {
    test('pins the leaving node out of flow before the tween runs', () => {
      const el = document.createElement('div')

      toolbarSwap.onLeave(el, vi.fn())

      const [tween] = gsap.getTweensOf(el)
      expect(el.style.position).toBe('absolute')
      expect(tween.vars).toMatchObject({ opacity: 0 })
    })

    test('pins the leaving node at its own box, not the toolbar edge', () => {
      const el = document.createElement('div')
      const box = { offsetTop: 0, offsetLeft: 386, offsetWidth: 252, offsetHeight: 56 }
      for (const [key, value] of Object.entries(box)) {
        Object.defineProperty(el, key, { value, configurable: true })
      }

      toolbarSwap.onLeave(el, vi.fn())

      expect(el.style).toMatchObject({ top: '0px', left: '386px', width: '252px', height: '56px' })
    })

    test('calls done once the fade completes', async () => {
      const el = document.createElement('div')
      const done = vi.fn()

      toolbarSwap.onLeave(el, done)
      finish(el)
      await flushPromises()

      expect(done).toHaveBeenCalledOnce()
    })
  })
})

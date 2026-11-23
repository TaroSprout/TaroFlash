import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { effectScope, nextTick, ref } from 'vue'
import { useDragScroll } from '@/composables/ui/drag-scroll'

let scope
let scroller
let el

function makeStrip({ offsets = [0, 100, 200, 300], scroll_width = 400, client_width = 100 } = {}) {
  const strip = document.createElement('div')

  Object.defineProperty(strip, 'scrollWidth', { value: scroll_width, configurable: true })
  Object.defineProperty(strip, 'clientWidth', { value: client_width, configurable: true })
  strip.style.scrollPaddingLeft = '0px'
  strip.scrollTo = vi.fn()

  for (const offset of offsets) {
    const child = document.createElement('button')

    child.setAttribute('data-testid', 'drag-scroll__item')
    Object.defineProperty(child, 'offsetLeft', { value: offset, configurable: true })
    strip.appendChild(child)
  }

  document.body.appendChild(strip)

  return strip
}

function pointer(type, init = {}) {
  const { pointerId = 1, pointerType = 'mouse', ...mouse_init } = init
  const event = new MouseEvent(type, { button: 0, clientX: 0, bubbles: true, ...mouse_init })

  Object.defineProperty(event, 'pointerId', { value: pointerId })
  Object.defineProperty(event, 'pointerType', { value: pointerType })

  return event
}

function down(target, init) {
  target.dispatchEvent(pointer('pointerdown', init))
}

function move(clientX, init) {
  window.dispatchEvent(pointer('pointermove', { clientX, ...init }))
}

function up(init) {
  window.dispatchEvent(pointer('pointerup', init))
}

async function setup(strip = makeStrip()) {
  el = strip
  scroller = ref(el)
  scope = effectScope()
  scope.run(() => useDragScroll(scroller))
  await nextTick()
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  scope?.stop()
  scope = undefined
  el?.remove()
  vi.useRealTimers()
})

describe('useDragScroll', () => {
  describe('drag start', () => {
    test('a mouse drag past the 5px threshold scrolls by the inverse of the pointer delta', async () => {
      await setup()
      el.scrollLeft = 150

      down(el, { clientX: 200 })
      move(170)

      expect(el.scrollLeft).toBe(180)
    })

    test('a move within the 5px threshold neither scrolls nor marks dragging', async () => {
      await setup()
      el.scrollLeft = 150

      down(el, { clientX: 200 })
      move(195)

      expect(el.scrollLeft).toBe(150)
      expect(el.hasAttribute('data-dragging')).toBe(false)
      expect(el.style.scrollSnapType).toBe('')
    })

    test('a move just past the threshold starts the drag', async () => {
      await setup()

      down(el, { clientX: 200 })
      move(194)

      expect(el.hasAttribute('data-dragging')).toBe(true)
    })

    test('a touch pointer never starts a drag', async () => {
      await setup()
      el.scrollLeft = 150

      down(el, { clientX: 200, pointerType: 'touch' })
      move(100, { pointerType: 'touch' })

      expect(el.scrollLeft).toBe(150)
      expect(el.hasAttribute('data-dragging')).toBe(false)
    })

    test('a pen pointer never starts a drag', async () => {
      await setup()

      down(el, { clientX: 200, pointerType: 'pen' })
      move(100, { pointerType: 'pen' })

      expect(el.hasAttribute('data-dragging')).toBe(false)
    })

    test('a non-left mouse button never starts a drag', async () => {
      await setup()

      down(el, { clientX: 200, button: 2 })
      move(100)

      expect(el.hasAttribute('data-dragging')).toBe(false)
    })

    test('moves from a different pointer id are ignored', async () => {
      await setup()
      el.scrollLeft = 150

      down(el, { clientX: 200 })
      move(100, { pointerId: 2 })

      expect(el.scrollLeft).toBe(150)
      expect(el.hasAttribute('data-dragging')).toBe(false)
    })

    test('dragstart is default-prevented', async () => {
      await setup()
      const event = new Event('dragstart', { bubbles: true, cancelable: true })

      el.dispatchEvent(event)

      expect(event.defaultPrevented).toBe(true)
    })
  })

  describe('snap handling', () => {
    test('scroll snap is switched off inline while dragging', async () => {
      await setup()

      down(el, { clientX: 200 })
      move(100)

      expect(el.style.scrollSnapType).toBe('none')
    })

    test('release restores snap and clears the dragging marker', async () => {
      await setup()

      down(el, { clientX: 200 })
      move(100)
      up()

      expect(el.style.scrollSnapType).toBe('')
      expect(el.hasAttribute('data-dragging')).toBe(false)
    })

    test('release smooth-scrolls to the nearest child snap point', async () => {
      await setup()
      el.scrollLeft = 120

      down(el, { clientX: 200 })
      move(190)
      up()

      expect(el.scrollTo).toHaveBeenCalledWith({ left: 100, behavior: 'smooth' })
    })

    test('the snap target subtracts the scroll padding', async () => {
      const strip = makeStrip({ offsets: [0, 120, 240, 360] })
      strip.style.scrollPaddingLeft = '20px'
      await setup(strip)
      el.scrollLeft = 85

      down(el, { clientX: 200 })
      move(190)
      up()

      expect(el.scrollTo).toHaveBeenCalledWith({ left: 100, behavior: 'smooth' })
    })

    test('the snap target is clamped to the maximum scroll', async () => {
      await setup(makeStrip({ offsets: [0, 100, 350], scroll_width: 400, client_width: 100 }))
      el.scrollLeft = 330

      down(el, { clientX: 200 })
      move(190)
      up()

      expect(el.scrollTo).toHaveBeenCalledWith({ left: 300, behavior: 'smooth' })
    })

    test('a release at the maximum scroll snaps to the end rather than an earlier card', async () => {
      const offsets = Array.from({ length: 10 }, (_, index) => 14 + index * 114)
      const strip = makeStrip({ offsets, scroll_width: 1156, client_width: 430 })
      strip.style.scrollPaddingLeft = '14px'
      await setup(strip)
      el.scrollLeft = 700

      down(el, { clientX: 200 })
      move(174)
      up()

      expect(el.scrollTo).toHaveBeenCalledWith({ left: 726, behavior: 'smooth' })
    })

    test('the snap target is clamped to zero', async () => {
      const strip = makeStrip({ offsets: [0, 100] })
      strip.style.scrollPaddingLeft = '30px'
      await setup(strip)
      el.scrollLeft = 15

      down(el, { clientX: 190 })
      move(200)
      up()

      expect(el.scrollTo).toHaveBeenCalledWith({ left: 0, behavior: 'smooth' })
    })

    test('releasing without having crossed the threshold does not snap', async () => {
      await setup()

      down(el, { clientX: 200 })
      move(198)
      up()

      expect(el.scrollTo).not.toHaveBeenCalled()
    })

    test('pointercancel ends the drag like a release', async () => {
      await setup()

      down(el, { clientX: 200 })
      move(100)
      window.dispatchEvent(pointer('pointercancel'))

      expect(el.hasAttribute('data-dragging')).toBe(false)
      expect(el.style.scrollSnapType).toBe('')
      expect(el.scrollTo).toHaveBeenCalledTimes(1)
    })
  })

  describe('click swallow', () => {
    test('the first click after a drag is stopped and default-prevented before it reaches a child', async () => {
      await setup()
      const child_click = vi.fn()
      const item = el.querySelector('[data-testid="drag-scroll__item"]')
      const click = new MouseEvent('click', { bubbles: true, cancelable: true })

      item.addEventListener('click', child_click)
      down(el, { clientX: 200 })
      move(100)
      up()
      item.dispatchEvent(click)

      expect(child_click).not.toHaveBeenCalled()
      expect(click.defaultPrevented).toBe(true)
    })

    test('only the first click is swallowed', async () => {
      await setup()
      const child_click = vi.fn()
      const item = el.querySelector('[data-testid="drag-scroll__item"]')

      item.addEventListener('click', child_click)
      down(el, { clientX: 200 })
      move(100)
      up()
      item.click()
      item.click()

      expect(child_click).toHaveBeenCalledTimes(1)
    })

    test('a click 350ms after the drag is no longer swallowed', async () => {
      await setup()
      const child_click = vi.fn()
      const item = el.querySelector('[data-testid="drag-scroll__item"]')

      item.addEventListener('click', child_click)
      down(el, { clientX: 200 })
      move(100)
      up()
      vi.advanceTimersByTime(350)
      item.click()

      expect(child_click).toHaveBeenCalledTimes(1)
    })

    test('a click just before 350ms is still swallowed', async () => {
      await setup()
      const child_click = vi.fn()
      const item = el.querySelector('[data-testid="drag-scroll__item"]')

      item.addEventListener('click', child_click)
      down(el, { clientX: 200 })
      move(100)
      up()
      vi.advanceTimersByTime(349)
      item.click()

      expect(child_click).not.toHaveBeenCalled()
    })

    test('a plain click without a drag passes through', async () => {
      await setup()
      const child_click = vi.fn()
      const item = el.querySelector('[data-testid="drag-scroll__item"]')

      item.addEventListener('click', child_click)
      down(el, { clientX: 200 })
      move(198)
      up()
      item.click()

      expect(child_click).toHaveBeenCalledTimes(1)
    })
  })

  describe('cleanup', () => {
    test('after scope disposal a mouse drag no longer marks the strip dragging', async () => {
      await setup()

      scope.stop()
      down(el, { clientX: 200 })
      move(100)

      expect(el.hasAttribute('data-dragging')).toBe(false)
    })

    test('scope disposal mid-drag restores snap and the dragging marker', async () => {
      await setup()

      down(el, { clientX: 200 })
      move(100)
      scope.stop()
      const after_stop = el.scrollLeft
      move(0)

      expect(el.hasAttribute('data-dragging')).toBe(false)
      expect(el.style.scrollSnapType).toBe('')
      expect(el.scrollLeft).toBe(after_stop)
    })

    test('changing the ref detaches the old element and attaches the new one', async () => {
      await setup()
      const next = makeStrip()

      scroller.value = next
      await nextTick()
      down(el, { clientX: 200 })
      move(100)

      expect(el.hasAttribute('data-dragging')).toBe(false)
      expect(next.hasAttribute('data-dragging')).toBe(false)

      up()
      down(next, { clientX: 200 })
      move(100)

      expect(next.hasAttribute('data-dragging')).toBe(true)
      next.remove()
    })

    test('clearing the ref stops a mouse drag from marking the strip dragging', async () => {
      await setup()

      scroller.value = null
      await nextTick()
      down(el, { clientX: 200 })
      move(100)

      expect(el.hasAttribute('data-dragging')).toBe(false)
    })
  })
})

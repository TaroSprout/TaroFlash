import { describe, test, expect, afterEach, beforeEach, vi } from 'vite-plus/test'
import { createApp, shallowRef } from 'vue'

const { mockEmitSfx, mockHapticTap } = vi.hoisted(() => ({
  mockEmitSfx: vi.fn(),
  mockHapticTap: vi.fn()
}))

vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx }))
vi.mock('@/platform/haptics', () => ({ tap: mockHapticTap }))

const { useWordGesture } = await import('@/composables/audio-reader/word-gesture')

let app = null
let container = null
let originalElementFromPoint = null

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  app?.unmount()
  app = null
  container?.remove()
  container = null
  if (originalElementFromPoint !== null) {
    document.elementFromPoint = originalElementFromPoint
    originalElementFromPoint = null
  }
  vi.useRealTimers()
  vi.clearAllMocks()
})

function pointAt(lookup) {
  originalElementFromPoint ??= document.elementFromPoint
  document.elementFromPoint = (x, y) => lookup(x, y)
}

function pointer(pointerType, clientX = 0, clientY = 0) {
  return {
    pointerType,
    pointerId: 1,
    clientX,
    clientY,
    currentTarget: { setPointerCapture: vi.fn() },
    preventDefault: vi.fn()
  }
}

function addWord(content, index) {
  const el = document.createElement('span')
  el.setAttribute('data-word-index', String(index))
  content.appendChild(el)
  return el
}

function mountGesture({ matchRangeAt = () => null, onManualScroll } = {}) {
  container = document.createElement('div')
  document.body.appendChild(container)
  const content_el = document.createElement('div')
  container.appendChild(content_el)
  const content = shallowRef(content_el)

  const commitRange = vi.fn()
  const onDismiss = vi.fn()
  const matchSpy = vi.fn(matchRangeAt)
  let gesture

  app = createApp({
    setup() {
      gesture = useWordGesture({
        content,
        matchRangeAt: matchSpy,
        commitRange,
        onDismiss,
        onManualScroll
      })
      return () => null
    }
  })
  app.mount(document.createElement('div'))

  return { gesture, content_el, commitRange, onDismiss, matchSpy }
}

describe('useWordGesture', () => {
  describe('mouse', () => {
    test('a press on a word anchors and focuses it and captures the pointer', () => {
      const { gesture, content_el } = mountGesture()
      const word = addWord(content_el, 4)
      pointAt(() => word)
      const down = pointer('mouse', 1, 1)

      gesture.onPointerDown(down)

      expect(gesture.anchor_index.value).toBe(4)
      expect(gesture.focus_index.value).toBe(4)
      expect(down.preventDefault).toHaveBeenCalled()
      expect(down.currentTarget.setPointerCapture).toHaveBeenCalledWith(1)
    })

    test('a press survives a rejected pointer capture', () => {
      const { gesture, content_el } = mountGesture()
      const word = addWord(content_el, 4)
      pointAt(() => word)
      const down = pointer('mouse')
      down.currentTarget.setPointerCapture = () => {
        throw new Error('not active')
      }

      gesture.onPointerDown(down)

      expect(gesture.anchor_index.value).toBe(4)
    })

    test('a click commits the matched phrase when there is one', () => {
      const { gesture, content_el, commitRange } = mountGesture({
        matchRangeAt: () => ({ lo: 3, hi: 6 })
      })
      const word = addWord(content_el, 4)
      pointAt(() => word)

      gesture.onPointerDown(pointer('mouse'))
      gesture.onPointerUp(pointer('mouse'))

      expect(commitRange).toHaveBeenCalledWith({ lo: 3, hi: 6 })
      expect(gesture.anchor_index.value).toBeNull()
    })

    test('a click on an unmatched word commits just that word', () => {
      const { gesture, content_el, commitRange } = mountGesture()
      const word = addWord(content_el, 4)
      pointAt(() => word)

      gesture.onPointerDown(pointer('mouse'))
      gesture.onPointerUp(pointer('mouse'))

      expect(commitRange).toHaveBeenCalledWith({ lo: 4, hi: 4 })
    })

    test('a drag commits the swept range in order, ignoring the phrase match', () => {
      const { gesture, content_el, commitRange, matchSpy } = mountGesture({
        matchRangeAt: () => ({ lo: 0, hi: 99 })
      })
      const w5 = addWord(content_el, 5)
      const w2 = addWord(content_el, 2)
      let current = w5
      pointAt(() => current)

      gesture.onPointerDown(pointer('mouse'))
      current = w2
      gesture.onPointerMove(pointer('mouse'))
      gesture.onPointerUp(pointer('mouse'))

      expect(commitRange).toHaveBeenCalledWith({ lo: 2, hi: 5 })
      expect(matchSpy).not.toHaveBeenCalled()
      expect(mockEmitSfx).toHaveBeenCalledWith('gesture.tick')
    })

    test('a drag holds its last extent while the pointer is over a gap', () => {
      const { gesture, content_el } = mountGesture()
      const w1 = addWord(content_el, 1)
      const w3 = addWord(content_el, 3)
      let current = w1
      pointAt(() => current)

      gesture.onPointerDown(pointer('mouse'))
      current = w3
      gesture.onPointerMove(pointer('mouse'))
      current = content_el
      gesture.onPointerMove(pointer('mouse'))

      expect(gesture.focus_index.value).toBe(3)
    })

    test('hover follows the pointer when idle', () => {
      const { gesture, content_el } = mountGesture()
      const word = addWord(content_el, 8)
      pointAt(() => word)

      gesture.onPointerMove(pointer('mouse'))

      expect(gesture.focus_index.value).toBe(8)
    })

    test('hover is frozen while a committed selection stands', () => {
      const { gesture, content_el } = mountGesture()
      const w1 = addWord(content_el, 1)
      const w2 = addWord(content_el, 2)
      let current = w1
      pointAt(() => current)
      gesture.committed.value = { lo: 1, hi: 1 }

      current = w2
      gesture.onPointerMove(pointer('mouse'))

      expect(gesture.focus_index.value).toBeNull()
    })

    test('pointer leave clears hover when idle', () => {
      const { gesture, content_el } = mountGesture()
      const word = addWord(content_el, 8)
      pointAt(() => word)
      gesture.onPointerMove(pointer('mouse'))

      gesture.onPointerLeave()

      expect(gesture.focus_index.value).toBeNull()
    })

    test('pointer leave keeps the focus mid-drag', () => {
      const { gesture, content_el } = mountGesture()
      const word = addWord(content_el, 8)
      pointAt(() => word)
      gesture.onPointerDown(pointer('mouse'))

      gesture.onPointerLeave()

      expect(gesture.focus_index.value).toBe(8)
    })

    test('a release with no press in flight commits nothing', () => {
      const { gesture, commitRange, onDismiss } = mountGesture()

      gesture.onPointerUp(pointer('mouse'))

      expect(commitRange).not.toHaveBeenCalled()
      expect(onDismiss).not.toHaveBeenCalled()
    })

    test('a press on empty space clears a standing selection and dismisses', () => {
      const { gesture, content_el, onDismiss } = mountGesture()
      pointAt(() => content_el)
      gesture.committed.value = { lo: 1, hi: 2 }

      gesture.onPointerDown(pointer('mouse'))

      expect(gesture.committed.value).toBeNull()
      expect(onDismiss).toHaveBeenCalledTimes(1)
      expect(gesture.anchor_index.value).toBeNull()
    })

    test('a press on empty space with nothing standing does not dismiss', () => {
      const { gesture, content_el, onDismiss } = mountGesture()
      pointAt(() => content_el)

      gesture.onPointerDown(pointer('mouse'))

      expect(onDismiss).not.toHaveBeenCalled()
    })

    test('a click inside the standing selection dismisses instead of reselecting', () => {
      const { gesture, content_el, commitRange, onDismiss } = mountGesture()
      const word = addWord(content_el, 4)
      pointAt(() => word)
      gesture.committed.value = { lo: 3, hi: 5 }

      gesture.onPointerDown(pointer('mouse'))
      gesture.onPointerUp(pointer('mouse'))

      expect(onDismiss).toHaveBeenCalledTimes(1)
      expect(commitRange).not.toHaveBeenCalled()
    })

    test('a drag starting inside the standing selection still commits the swept range', () => {
      const { gesture, content_el, commitRange, onDismiss } = mountGesture()
      const w4 = addWord(content_el, 4)
      const w7 = addWord(content_el, 7)
      let current = w4
      pointAt(() => current)
      gesture.committed.value = { lo: 3, hi: 5 }

      gesture.onPointerDown(pointer('mouse'))
      current = w7
      gesture.onPointerMove(pointer('mouse'))
      gesture.onPointerUp(pointer('mouse'))

      expect(commitRange).toHaveBeenCalledWith({ lo: 4, hi: 7 })
      expect(onDismiss).not.toHaveBeenCalled()
    })
  })

  describe('touch long-press', () => {
    test('arming anchors the word, shows the finger point and ticks haptics and sfx', () => {
      const { gesture, content_el } = mountGesture()
      const word = addWord(content_el, 2)
      pointAt(() => word)

      gesture.onPointerDown(pointer('touch', 30, 40))
      expect(gesture.anchor_index.value).toBeNull()
      vi.advanceTimersByTime(400)

      expect(gesture.anchor_index.value).toBe(2)
      expect(gesture.focus_index.value).toBe(2)
      expect(gesture.touch_point.value).toEqual({ x: 30, y: 40 })
      expect(mockHapticTap).toHaveBeenCalledTimes(1)
      expect(mockEmitSfx).toHaveBeenCalledWith('gesture.tick')
    })

    test('does not arm just before the long-press delay', () => {
      const { gesture, content_el } = mountGesture()
      const word = addWord(content_el, 2)
      pointAt(() => word)

      gesture.onPointerDown(pointer('touch'))
      vi.advanceTimersByTime(399)

      expect(gesture.anchor_index.value).toBeNull()
    })

    test('a press on empty space never arms', () => {
      const { gesture, content_el } = mountGesture()
      pointAt(() => content_el)

      gesture.onPointerDown(pointer('touch'))
      vi.advanceTimersByTime(1000)

      expect(gesture.anchor_index.value).toBeNull()
      expect(mockHapticTap).not.toHaveBeenCalled()
    })

    test('drifting past the slop before the delay cancels the arm and reports a manual scroll', () => {
      const onManualScroll = vi.fn()
      const { gesture, content_el } = mountGesture({ onManualScroll })
      const word = addWord(content_el, 2)
      pointAt(() => word)

      gesture.onPointerDown(pointer('touch', 0, 0))
      gesture.onPointerMove(pointer('touch', 0, 11))
      vi.advanceTimersByTime(1000)

      expect(gesture.anchor_index.value).toBeNull()
      expect(onManualScroll).toHaveBeenCalledTimes(1)
    })

    test('drift within the slop keeps the pending arm', () => {
      const onManualScroll = vi.fn()
      const { gesture, content_el } = mountGesture({ onManualScroll })
      const word = addWord(content_el, 2)
      pointAt(() => word)

      gesture.onPointerDown(pointer('touch', 0, 0))
      gesture.onPointerMove(pointer('touch', 6, 8))
      vi.advanceTimersByTime(400)

      expect(gesture.anchor_index.value).toBe(2)
      expect(onManualScroll).not.toHaveBeenCalled()
    })

    test('a move with no touch in flight does nothing', () => {
      const onManualScroll = vi.fn()
      const { gesture } = mountGesture({ onManualScroll })

      gesture.onPointerMove(pointer('touch', 500, 500))

      expect(onManualScroll).not.toHaveBeenCalled()
    })

    test('releasing before the delay cancels the arm', () => {
      const { gesture, content_el } = mountGesture()
      const word = addWord(content_el, 2)
      pointAt(() => word)

      gesture.onPointerDown(pointer('touch'))
      gesture.onPointerUp(pointer('touch'))
      vi.advanceTimersByTime(1000)

      expect(gesture.anchor_index.value).toBeNull()
      expect(mockHapticTap).not.toHaveBeenCalled()
    })

    test('unmounting cancels a pending arm', () => {
      const { gesture, content_el } = mountGesture()
      const word = addWord(content_el, 2)
      pointAt(() => word)
      gesture.onPointerDown(pointer('touch'))

      app.unmount()
      app = null
      vi.advanceTimersByTime(1000)

      expect(mockHapticTap).not.toHaveBeenCalled()
    })
  })

  describe('touch extend', () => {
    function armOn(index_a) {
      const mounted = mountGesture()
      const words = new Map()
      for (const i of [1, 2, 3, 4]) words.set(i, addWord(mounted.content_el, i))
      let current = words.get(index_a)
      pointAt(() => current)
      mounted.gesture.onPointerDown(pointer('touch', 5, 5))
      vi.advanceTimersByTime(400)
      vi.clearAllMocks()
      return { ...mounted, words, moveOver: (el) => (current = el) }
    }

    test('moving over a new word moves the focus, ticks and tracks the finger', () => {
      const { gesture, words, moveOver } = armOn(2)

      moveOver(words.get(4))
      gesture.onPointerMove(pointer('touch', 60, 7))

      expect(gesture.focus_index.value).toBe(4)
      expect(gesture.anchor_index.value).toBe(2)
      expect(gesture.touch_point.value).toEqual({ x: 60, y: 7 })
      expect(mockEmitSfx).toHaveBeenCalledWith('gesture.tick')
    })

    test('moving within the same word tracks the finger without ticking', () => {
      const { gesture } = armOn(2)

      gesture.onPointerMove(pointer('touch', 9, 9))

      expect(gesture.touch_point.value).toEqual({ x: 9, y: 9 })
      expect(mockEmitSfx).not.toHaveBeenCalled()
    })

    test('moving over a gap holds the last extent', () => {
      const { gesture, content_el, moveOver, words } = armOn(2)
      moveOver(words.get(3))
      gesture.onPointerMove(pointer('touch', 30, 5))

      moveOver(content_el)
      gesture.onPointerMove(pointer('touch', 40, 5))

      expect(gesture.focus_index.value).toBe(3)
    })

    test('travel past the slop while armed extends rather than cancels', () => {
      const onManualScroll = vi.fn()
      const mounted = mountGesture({ onManualScroll })
      const word = addWord(mounted.content_el, 1)
      pointAt(() => word)
      mounted.gesture.onPointerDown(pointer('touch', 0, 0))
      vi.advanceTimersByTime(400)

      mounted.gesture.onPointerMove(pointer('touch', 300, 300))

      expect(onManualScroll).not.toHaveBeenCalled()
      expect(mounted.gesture.anchor_index.value).toBe(1)
    })

    test('release commits the range in order even when dragged backward', () => {
      const { gesture, commitRange, moveOver, words } = armOn(4)
      moveOver(words.get(1))
      gesture.onPointerMove(pointer('touch', 5, 5))

      gesture.onPointerUp(pointer('touch'))

      expect(commitRange).toHaveBeenCalledWith({ lo: 1, hi: 4 })
    })

    test('release clears the drag state', () => {
      const { gesture } = armOn(2)

      gesture.onPointerUp(pointer('touch'))

      expect(gesture.anchor_index.value).toBeNull()
      expect(gesture.focus_index.value).toBeNull()
      expect(gesture.touch_point.value).toBeNull()
    })
  })

  describe('touch tap', () => {
    test('a tap on a matched word commits the phrase', () => {
      const { gesture, content_el, commitRange } = mountGesture({
        matchRangeAt: () => ({ lo: 1, hi: 3 })
      })
      const word = addWord(content_el, 2)
      pointAt(() => word)

      gesture.onPointerDown(pointer('touch'))
      gesture.onPointerUp(pointer('touch'))

      expect(commitRange).toHaveBeenCalledWith({ lo: 1, hi: 3 })
    })

    test('a tap inside the standing selection recommits that selection untouched', () => {
      const { gesture, content_el, commitRange, matchSpy } = mountGesture({
        matchRangeAt: () => ({ lo: 2, hi: 2 })
      })
      const word = addWord(content_el, 2)
      pointAt(() => word)
      gesture.committed.value = { lo: 1, hi: 4 }

      gesture.onPointerDown(pointer('touch'))
      gesture.onPointerUp(pointer('touch'))

      expect(commitRange).toHaveBeenCalledWith({ lo: 1, hi: 4 })
      expect(matchSpy).not.toHaveBeenCalled()
    })

    test('a tap on empty space clears the standing selection and dismisses', () => {
      const { gesture, content_el, onDismiss } = mountGesture()
      pointAt(() => content_el)
      gesture.committed.value = { lo: 1, hi: 4 }

      gesture.onPointerDown(pointer('touch'))
      gesture.onPointerUp(pointer('touch'))

      expect(gesture.committed.value).toBeNull()
      expect(onDismiss).toHaveBeenCalledTimes(1)
    })

    test('a release with no touch in flight commits and dismisses nothing', () => {
      const { gesture, commitRange, onDismiss } = mountGesture()

      gesture.onPointerUp(pointer('touch'))

      expect(commitRange).not.toHaveBeenCalled()
      expect(onDismiss).not.toHaveBeenCalled()
    })
  })

  describe('cancel', () => {
    test('cancelling an unarmed touch reports a manual scroll and forgets the tap', () => {
      const onManualScroll = vi.fn()
      const { gesture, content_el, commitRange, onDismiss } = mountGesture({ onManualScroll })
      const word = addWord(content_el, 2)
      pointAt(() => word)
      gesture.onPointerDown(pointer('touch'))

      gesture.onPointerCancel()
      gesture.onPointerUp(pointer('touch'))

      expect(onManualScroll).toHaveBeenCalledTimes(1)
      expect(commitRange).not.toHaveBeenCalled()
      expect(onDismiss).not.toHaveBeenCalled()
    })

    test('cancelling stops a pending long-press from arming', () => {
      const { gesture, content_el } = mountGesture()
      const word = addWord(content_el, 2)
      pointAt(() => word)
      gesture.onPointerDown(pointer('touch'))

      gesture.onPointerCancel()
      vi.advanceTimersByTime(1000)

      expect(gesture.anchor_index.value).toBeNull()
    })

    test('cancelling an armed selection drops it without reporting a manual scroll', () => {
      const onManualScroll = vi.fn()
      const { gesture, content_el, commitRange } = mountGesture({ onManualScroll })
      const word = addWord(content_el, 2)
      pointAt(() => word)
      gesture.onPointerDown(pointer('touch', 5, 5))
      vi.advanceTimersByTime(400)

      gesture.onPointerCancel()

      expect(onManualScroll).not.toHaveBeenCalled()
      expect(gesture.anchor_index.value).toBeNull()
      expect(gesture.touch_point.value).toBeNull()
      expect(commitRange).not.toHaveBeenCalled()
    })
  })

  describe('scroll blocking', () => {
    test('touchmove scrolls normally until a long-press arms', () => {
      const { gesture, content_el } = mountGesture()
      const word = addWord(content_el, 2)
      pointAt(() => word)
      gesture.onPointerDown(pointer('touch'))
      const early = new Event('touchmove', { cancelable: true })

      content_el.dispatchEvent(early)

      expect(early.defaultPrevented).toBe(false)
    })

    test('touchmove is prevented once a long-press has armed', () => {
      const { gesture, content_el } = mountGesture()
      const word = addWord(content_el, 2)
      pointAt(() => word)
      gesture.onPointerDown(pointer('touch'))
      vi.advanceTimersByTime(400)
      const armed = new Event('touchmove', { cancelable: true })

      content_el.dispatchEvent(armed)

      expect(armed.defaultPrevented).toBe(true)
    })

    test('touchmove scrolls again after the selection is released', () => {
      const { gesture, content_el } = mountGesture()
      const word = addWord(content_el, 2)
      pointAt(() => word)
      gesture.onPointerDown(pointer('touch'))
      vi.advanceTimersByTime(400)
      gesture.onPointerUp(pointer('touch'))
      const after = new Event('touchmove', { cancelable: true })

      content_el.dispatchEvent(after)

      expect(after.defaultPrevented).toBe(false)
    })

    test('unmounting removes the touchmove blocker', () => {
      const { gesture, content_el } = mountGesture()
      const word = addWord(content_el, 2)
      pointAt(() => word)
      gesture.onPointerDown(pointer('touch'))
      vi.advanceTimersByTime(400)

      app.unmount()
      app = null
      const after = new Event('touchmove', { cancelable: true })
      content_el.dispatchEvent(after)

      expect(after.defaultPrevented).toBe(false)
    })
  })

  describe('click swallowing', () => {
    function clickSpyOn(el) {
      const spy = vi.fn()
      el.addEventListener('click', spy)
      return spy
    }

    test('a click inside the content never reaches the page', () => {
      const { content_el } = mountGesture()
      const spy = clickSpyOn(content_el)

      content_el.dispatchEvent(new MouseEvent('click', { bubbles: true }))

      expect(spy).not.toHaveBeenCalled()
    })

    test('a click outside the content passes through', () => {
      mountGesture()
      const outside = document.createElement('button')
      container.appendChild(outside)
      const spy = clickSpyOn(outside)

      outside.dispatchEvent(new MouseEvent('click', { bubbles: true }))

      expect(spy).toHaveBeenCalledTimes(1)
    })

    test('a committed touch tap swallows exactly one trailing click anywhere', () => {
      const { gesture, content_el } = mountGesture()
      const word = addWord(content_el, 2)
      pointAt(() => word)
      const outside = document.createElement('button')
      container.appendChild(outside)
      const spy = clickSpyOn(outside)

      gesture.onPointerDown(pointer('touch'))
      gesture.onPointerUp(pointer('touch'))
      outside.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      expect(spy).not.toHaveBeenCalled()

      outside.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      expect(spy).toHaveBeenCalledTimes(1)
    })

    test('a committed armed selection also swallows its trailing click', () => {
      const { gesture, content_el } = mountGesture()
      const word = addWord(content_el, 2)
      pointAt(() => word)
      const outside = document.createElement('button')
      container.appendChild(outside)
      const spy = clickSpyOn(outside)

      gesture.onPointerDown(pointer('touch'))
      vi.advanceTimersByTime(400)
      gesture.onPointerUp(pointer('touch'))
      outside.dispatchEvent(new MouseEvent('click', { bubbles: true }))

      expect(spy).not.toHaveBeenCalled()
    })

    test('a fresh pointerdown disarms a swallow whose click never came', () => {
      const { gesture, content_el } = mountGesture()
      const word = addWord(content_el, 2)
      pointAt(() => word)
      const outside = document.createElement('button')
      container.appendChild(outside)
      const spy = clickSpyOn(outside)
      gesture.onPointerDown(pointer('touch'))
      gesture.onPointerUp(pointer('touch'))

      window.dispatchEvent(new Event('pointerdown'))
      outside.dispatchEvent(new MouseEvent('click', { bubbles: true }))

      expect(spy).toHaveBeenCalledTimes(1)
    })

    test('a tap on empty space arms no swallow', () => {
      const { gesture, content_el } = mountGesture()
      pointAt(() => content_el)
      const outside = document.createElement('button')
      container.appendChild(outside)
      const spy = clickSpyOn(outside)

      gesture.onPointerDown(pointer('touch'))
      gesture.onPointerUp(pointer('touch'))
      outside.dispatchEvent(new MouseEvent('click', { bubbles: true }))

      expect(spy).toHaveBeenCalledTimes(1)
    })

    test('unmounting removes the click swallow', () => {
      const { content_el } = mountGesture()
      const spy = clickSpyOn(content_el)

      app.unmount()
      app = null
      content_el.dispatchEvent(new MouseEvent('click', { bubbles: true }))

      expect(spy).toHaveBeenCalledTimes(1)
    })
  })
})

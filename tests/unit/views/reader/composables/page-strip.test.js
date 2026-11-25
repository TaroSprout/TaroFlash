import { describe, test, expect, afterEach, beforeEach, vi } from 'vite-plus/test'
import { createApp, nextTick, ref, shallowRef } from 'vue'
import { numbered } from '@tests/fixtures/numbered'

const { mockUseMotionStore } = vi.hoisted(() => ({ mockUseMotionStore: vi.fn() }))

vi.mock('@/stores/motion', () => ({ useMotionStore: mockUseMotionStore }))

const { usePageStrip } = await import('@/views/reader/composables/page-strip')

const SIZE = 300

let app = null

beforeEach(() => {
  vi.useFakeTimers()
  mockUseMotionStore.mockReturnValue({ prefers_reduced_motion: false })
})

afterEach(() => {
  app?.unmount()
  app = null
  delete window.onscrollend
  vi.useRealTimers()
  vi.clearAllMocks()
})

function makeScroller() {
  const el = document.createElement('div')
  let left = 0
  Object.defineProperty(el, 'scrollLeft', {
    get: () => left,
    set: (value) => (left = value),
    configurable: true
  })
  el.scrollTo = vi.fn(({ left: to }) => (left = to))
  return el
}

// Spreads of ten words each: spread n is keyed by word n * 10.
function keysFor(count, first = 0) {
  return numbered(count, first, (n) => n * 10)
}

function withPageStrip({
  scrollend = false,
  spread_count = 5,
  spread_keys,
  position,
  ready,
  onTurn = vi.fn()
} = {}) {
  if (scrollend) window.onscrollend = null

  let result
  const el = makeScroller()
  const scroller = shallowRef(el)
  const keys = spread_keys ?? ref(keysFor(spread_count))
  const shown = position ?? ref(0)
  const is_ready = ready ?? ref(true)

  const host = createApp({
    setup() {
      result = usePageStrip({
        scroller,
        spread_keys: () => keys.value,
        item_size: () => SIZE,
        position: () => shown.value,
        ready: () => is_ready.value,
        onTurn
      })
      return () => null
    }
  })

  host.mount(document.createElement('div'))
  app = host

  return { ...result, el, keys, position: shown, ready: is_ready, onTurn }
}

const keysOf = (spreads) => spreads.value.map((s) => s.key)

// A reader's swipe that comes to rest at `left`.
async function swipe(el, left, { scrollend = false } = {}) {
  el.scrollLeft = left
  el.dispatchEvent(new Event('scroll'))
  if (scrollend) el.dispatchEvent(new Event('scrollend'))
  else vi.advanceTimersByTime(80)
  await nextTick()
}

describe('usePageStrip', () => {
  describe('the window', () => {
    test('holds the shown spread and its neighbours, the shown one in the middle', async () => {
      const { spreads, center, el } = withPageStrip({ position: ref(25) })
      await nextTick()

      expect(keysOf(spreads)).toEqual([10, 20, 30])
      expect(center.value).toBe(1)
      expect(el.scrollLeft).toBe(SIZE)
    })

    test('holds fewer spreads at the start of the book', async () => {
      const { spreads, center, el } = withPageStrip({ position: ref(0) })
      await nextTick()

      expect(keysOf(spreads)).toEqual([0, 10])
      expect(center.value).toBe(0)
      expect(el.scrollLeft).toBe(0)
    })

    test('holds fewer spreads at the end of the book', async () => {
      const { spreads, center } = withPageStrip({ position: ref(999) })
      await nextTick()

      expect(keysOf(spreads)).toEqual([30, 40])
      expect(center.value).toBe(1)
    })
  })

  describe('a swipe at rest', () => {
    test('on the next spread turns to it, then shifts the window and the offset back', async () => {
      const { spreads, el, onTurn } = withPageStrip({ position: ref(20) })
      await nextTick()

      await swipe(el, 2 * SIZE)

      expect(onTurn).toHaveBeenCalledWith(30)
      expect(keysOf(spreads)).toEqual([20, 30, 40])
      expect(el.scrollLeft).toBe(SIZE)
    })

    test('on the previous spread turns to it', async () => {
      const { spreads, el, onTurn } = withPageStrip({ position: ref(20) })
      await nextTick()

      await swipe(el, 0)

      expect(onTurn).toHaveBeenCalledWith(10)
      expect(keysOf(spreads)).toEqual([0, 10, 20])
      expect(el.scrollLeft).toBe(SIZE)
    })

    test('on the shown spread turns nothing', async () => {
      const { el, onTurn } = withPageStrip({ position: ref(20) })
      await nextTick()

      await swipe(el, SIZE)

      expect(onTurn).not.toHaveBeenCalled()
    })

    test('waits for the offset to line up with a spread', async () => {
      const { el, onTurn, at_rest } = withPageStrip({ position: ref(20) })
      await nextTick()

      await swipe(el, 450)
      expect(onTurn).not.toHaveBeenCalled()
      expect(at_rest.value).toBe(false)

      await swipe(el, 2 * SIZE)
      expect(onTurn).toHaveBeenCalledWith(30)
      expect(at_rest.value).toBe(true)
    })

    test('uses scrollend where the browser has it', async () => {
      const { el, onTurn } = withPageStrip({ scrollend: true, position: ref(20) })
      await nextTick()

      el.scrollLeft = 2 * SIZE
      el.dispatchEvent(new Event('scroll'))
      vi.advanceTimersByTime(500)
      expect(onTurn).not.toHaveBeenCalled()

      el.dispatchEvent(new Event('scrollend'))
      expect(onTurn).toHaveBeenCalledWith(30)
    })

    test('is no turn while the pages lay out', async () => {
      const { el, onTurn } = withPageStrip({ position: ref(20), ready: ref(false) })
      await nextTick()

      await swipe(el, 2 * SIZE)

      expect(onTurn).not.toHaveBeenCalled()
    })
  })

  describe('at_rest', () => {
    test('goes false as a swipe starts and true once it rests', async () => {
      const { el, at_rest } = withPageStrip({ position: ref(20) })
      await nextTick()

      el.scrollLeft = 350
      el.dispatchEvent(new Event('scroll'))
      expect(at_rest.value).toBe(false)

      await swipe(el, SIZE)
      expect(at_rest.value).toBe(true)
    })

    test('stays true while the strip puts its offset back on the shown spread', async () => {
      const { el, at_rest } = withPageStrip({ position: ref(20) })
      await nextTick()

      el.dispatchEvent(new Event('scroll'))

      expect(at_rest.value).toBe(true)
    })
  })

  describe('position', () => {
    test('a step to the next spread slides there natively, then shifts the window', async () => {
      const position = ref(20)
      const { el, spreads, at_rest, onTurn } = withPageStrip({ position })
      await nextTick()

      position.value = 30
      await nextTick()

      expect(el.scrollTo).toHaveBeenCalledWith({ left: 2 * SIZE, behavior: 'smooth' })
      el.dispatchEvent(new Event('scroll'))
      expect(at_rest.value).toBe(true)

      vi.advanceTimersByTime(80)
      await nextTick()

      expect(keysOf(spreads)).toEqual([20, 30, 40])
      expect(el.scrollLeft).toBe(SIZE)
      expect(onTurn).not.toHaveBeenCalled()
    })

    test('under reduced motion a step jumps', async () => {
      mockUseMotionStore.mockReturnValue({ prefers_reduced_motion: true })
      const position = ref(20)
      const { el, spreads } = withPageStrip({ position })
      await nextTick()

      position.value = 30
      await nextTick()

      expect(el.scrollTo).not.toHaveBeenCalled()
      expect(keysOf(spreads)).toEqual([20, 30, 40])
      expect(el.scrollLeft).toBe(SIZE)
    })

    test('a larger move rebuilds the window around the new spread', async () => {
      const position = ref(0)
      const { el, spreads } = withPageStrip({ position })
      await nextTick()

      position.value = 37
      await nextTick()

      expect(el.scrollTo).not.toHaveBeenCalled()
      expect(keysOf(spreads)).toEqual([20, 30, 40])
      expect(el.scrollLeft).toBe(SIZE)
    })

    test('a word on the shown spread moves nothing', async () => {
      const position = ref(20)
      const { el, spreads } = withPageStrip({ position })
      await nextTick()
      const before = spreads.value

      position.value = 27
      await nextTick()

      expect(el.scrollTo).not.toHaveBeenCalled()
      expect(spreads.value).toBe(before)
    })

    test('a move during a swipe waits for it to rest', async () => {
      const position = ref(20)
      const { el, spreads } = withPageStrip({ position })
      await nextTick()

      el.scrollLeft = 350
      el.dispatchEvent(new Event('scroll'))
      position.value = 40
      await nextTick()
      expect(keysOf(spreads)).toEqual([10, 20, 30])

      await swipe(el, SIZE)

      expect(keysOf(spreads)).toEqual([30, 40])
    })
  })

  describe('ready', () => {
    test('shows the spread holding the position once the pages are ready', async () => {
      const ready = ref(false)
      const keys = ref([])
      const { el, spreads, onTurn } = withPageStrip({
        ready,
        spread_keys: keys,
        position: ref(25)
      })

      keys.value = keysFor(3)
      ready.value = true
      await nextTick()

      expect(keysOf(spreads)).toEqual([10, 20])
      expect(el.scrollLeft).toBe(SIZE)
      expect(onTurn).not.toHaveBeenCalled()
    })
  })

  describe('pages laid out elsewhere in the book', () => {
    test('earlier spreads moving in leave the offset on the shown spread', async () => {
      const keys = ref(keysFor(3, 2))
      const { el, spreads, onTurn } = withPageStrip({ spread_keys: keys, position: ref(30) })
      await nextTick()
      expect(el.scrollLeft).toBe(SIZE)

      keys.value = keysFor(5)
      await nextTick()

      expect(keysOf(spreads)).toEqual([20, 30, 40])
      expect(el.scrollLeft).toBe(SIZE)
      expect(onTurn).not.toHaveBeenCalled()
    })

    test('mid-swipe, the window keeps its spreads and follows them by key', async () => {
      const keys = ref(keysFor(3, 2))
      const { el, spreads, onTurn } = withPageStrip({ spread_keys: keys, position: ref(20) })
      await nextTick()
      expect(keysOf(spreads)).toEqual([20, 30])

      el.scrollLeft = 150
      el.dispatchEvent(new Event('scroll'))
      keys.value = keysFor(5)
      await nextTick()

      expect(keysOf(spreads)).toEqual([20, 30])
      expect(spreads.value.map((s) => s.index)).toEqual([2, 3])
      expect(el.scrollLeft).toBe(150)

      await swipe(el, SIZE)

      expect(onTurn).toHaveBeenCalledWith(30)
      expect(keysOf(spreads)).toEqual([20, 30, 40])
      expect(el.scrollLeft).toBe(SIZE)
    })
  })

  describe('destination', () => {
    function drag(el, left) {
      el.scrollLeft = left
      el.dispatchEvent(new Event('scroll'))
    }

    test('is the shown spread at rest', async () => {
      const { destination } = withPageStrip({ position: ref(20) })
      await nextTick()

      expect(destination.value).toBe(20)
    })

    test('turns to the next spread as soon as a drag heads there', async () => {
      const { el, destination } = withPageStrip({ position: ref(20) })
      await nextTick()

      drag(el, SIZE + 40)

      expect(destination.value).toBe(30)
    })

    test('turns to the previous spread as soon as a drag heads there', async () => {
      const { el, destination } = withPageStrip({ position: ref(20) })
      await nextTick()

      drag(el, SIZE - 40)

      expect(destination.value).toBe(10)
    })

    test('falls back to the shown spread when the drag reverses to its start', async () => {
      const { el, destination } = withPageStrip({ position: ref(20) })
      await nextTick()

      drag(el, SIZE + 40)
      expect(destination.value).toBe(30)

      drag(el, SIZE)

      expect(destination.value).toBe(20)
    })

    test('stays on the shown spread when a drag has no spread to head to', async () => {
      const { el, destination } = withPageStrip({ position: ref(0) })
      await nextTick()

      drag(el, -40)

      expect(destination.value).toBe(0)
    })

    test('names the destination of a programmatic slide immediately', async () => {
      const position = ref(20)
      const { destination } = withPageStrip({ position })
      await nextTick()

      position.value = 30
      await nextTick()

      expect(destination.value).toBe(30)
    })

    test('follows a drag the reader finishes onto the new spread', async () => {
      const { el, destination, onTurn } = withPageStrip({ position: ref(20) })
      await nextTick()

      drag(el, SIZE + 40)
      await swipe(el, 2 * SIZE)

      expect(onTurn).toHaveBeenCalledWith(30)
      expect(destination.value).toBe(30)
    })

    test('a drag that settles back on the shown spread leaves it the destination', async () => {
      const { el, destination, onTurn } = withPageStrip({ position: ref(20) })
      await nextTick()

      drag(el, SIZE + 40)
      await swipe(el, SIZE)

      expect(onTurn).not.toHaveBeenCalled()
      expect(destination.value).toBe(20)
    })
  })
})

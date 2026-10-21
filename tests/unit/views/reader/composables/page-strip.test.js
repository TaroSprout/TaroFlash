import { describe, test, expect, afterEach, beforeEach, vi } from 'vite-plus/test'
import { computed, createApp, nextTick, ref, shallowRef } from 'vue'

const { mockMeasure, mockSlideScroller, mockUseMotionStore } = vi.hoisted(() => ({
  mockMeasure: vi.fn(),
  mockSlideScroller: vi.fn(),
  mockUseMotionStore: vi.fn()
}))

vi.mock('@tanstack/vue-virtual', () => ({
  useVirtualizer: () => computed(() => ({ measure: mockMeasure }))
}))
vi.mock('@/stores/motion', () => ({ useMotionStore: mockUseMotionStore }))
vi.mock('@/utils/animations/page-strip', () => ({ slideScroller: mockSlideScroller }))

const { usePageStrip } = await import('@/views/reader/composables/page-strip')

let app = null

beforeEach(() => {
  vi.useFakeTimers()
  mockUseMotionStore.mockReturnValue({ prefers_reduced_motion: false })
  mockSlideScroller.mockImplementation((_el, _to, onDone) => onDone())
})

afterEach(() => {
  app?.unmount()
  app = null
  vi.useRealTimers()
  vi.clearAllMocks()
})

function makeScroller(scrollLeft = 0) {
  const el = document.createElement('div')
  Object.defineProperty(el, 'scrollLeft', {
    value: scrollLeft,
    writable: true,
    configurable: true
  })
  el.style.scrollSnapType = ''
  return el
}

// Spreads of ten words each: spread n is keyed by word n * 10.
function keysFor(count, first = 0) {
  return Array.from({ length: count }, (_, n) => (first + n) * 10)
}

function withPageStrip({
  scroller_el,
  spread_count = 3,
  spread_keys,
  item_size = 300,
  position,
  ready,
  onTurn = vi.fn()
} = {}) {
  let result
  const scroller = shallowRef(scroller_el ?? makeScroller())
  const keys = spread_keys ?? ref(keysFor(spread_count))
  const shown = position ?? ref(0)
  const is_ready = ready ?? ref(true)

  const host = createApp({
    setup() {
      result = usePageStrip({
        scroller,
        spread_keys: () => keys.value,
        item_size: () => item_size,
        position: () => shown.value,
        ready: () => is_ready.value,
        onTurn
      })
      return () => null
    }
  })

  host.mount(document.createElement('div'))
  app = host

  vi.advanceTimersByTime(20)

  return { ...result, scroller, keys, position: shown, ready: is_ready, onTurn }
}

describe('usePageStrip', () => {
  describe('commitScroll', () => {
    test('re-arms the idle timer instead of committing on a misaligned settle', () => {
      const el = makeScroller()
      const { onTurn, displayed_spread } = withPageStrip({ scroller_el: el })

      el.scrollLeft = 100
      el.dispatchEvent(new Event('scroll'))
      vi.advanceTimersByTime(80)

      expect(onTurn).not.toHaveBeenCalled()
      expect(displayed_spread.value).toBe(0)

      vi.advanceTimersByTime(80)
      expect(onTurn).not.toHaveBeenCalled()
    })

    test('commits on an aligned settle to a new slot — updates displayed_spread and turns to its first word', () => {
      const el = makeScroller()
      const { onTurn, displayed_spread } = withPageStrip({ scroller_el: el })

      el.dispatchEvent(new Event('wheel'))
      el.scrollLeft = 300
      el.dispatchEvent(new Event('scroll'))
      vi.advanceTimersByTime(80)

      expect(displayed_spread.value).toBe(1)
      expect(onTurn).toHaveBeenCalledWith(10)
    })

    test('an aligned settle to the SAME slot does not fire onTurn', () => {
      const el = makeScroller(0)
      const { onTurn, displayed_spread } = withPageStrip({ scroller_el: el })

      el.dispatchEvent(new Event('scroll'))
      vi.advanceTimersByTime(80)

      expect(displayed_spread.value).toBe(0)
      expect(onTurn).not.toHaveBeenCalled()
    })
  })

  describe('gesture', () => {
    test('a scroll the reader did not make is no turn, and snaps back', () => {
      const el = makeScroller()
      const { onTurn, displayed_spread } = withPageStrip({ scroller_el: el })

      el.scrollLeft = 600
      el.dispatchEvent(new Event('scroll'))
      vi.advanceTimersByTime(80)

      expect(onTurn).not.toHaveBeenCalled()
      expect(displayed_spread.value).toBe(0)
      expect(el.scrollLeft).toBe(0)
    })
  })

  describe('snapping', () => {
    test('is off until a gesture, and off again once the turn commits', () => {
      const el = makeScroller()
      const { snapping } = withPageStrip({ scroller_el: el })
      expect(snapping.value).toBe(false)

      el.dispatchEvent(new Event('touchstart'))
      expect(snapping.value).toBe(true)

      el.scrollLeft = 300
      el.dispatchEvent(new Event('scroll'))
      vi.advanceTimersByTime(80)

      expect(snapping.value).toBe(false)
    })

    test('a gesture that scrolls nothing lets go', () => {
      const el = makeScroller()
      const { snapping, onTurn } = withPageStrip({ scroller_el: el })

      el.dispatchEvent(new Event('touchstart'))
      vi.advanceTimersByTime(500)
      expect(snapping.value).toBe(false)

      el.scrollLeft = 300
      el.dispatchEvent(new Event('scroll'))
      vi.advanceTimersByTime(80)
      expect(onTurn).not.toHaveBeenCalled()
    })
  })

  describe('ready', () => {
    test('a scroll while the pages lay out is no turn', () => {
      const el = makeScroller()
      const { onTurn, displayed_spread } = withPageStrip({ scroller_el: el, ready: ref(false) })

      el.scrollLeft = 300
      el.dispatchEvent(new Event('scroll'))
      vi.advanceTimersByTime(200)

      expect(onTurn).not.toHaveBeenCalled()
      expect(displayed_spread.value).toBe(0)
    })

    test('shows the spread holding the position once the pages are ready', async () => {
      const el = makeScroller()
      const ready = ref(false)
      const keys = ref([])
      const position = ref(25)
      const { onTurn, displayed_spread } = withPageStrip({
        scroller_el: el,
        ready,
        spread_keys: keys,
        position
      })

      keys.value = keysFor(3)
      ready.value = true
      await nextTick()

      expect(displayed_spread.value).toBe(2)
      expect(el.scrollLeft).toBe(600)
      expect(onTurn).not.toHaveBeenCalled()
    })
  })

  describe('position', () => {
    test('shows the spread holding a word inside it', async () => {
      const position = ref(0)
      const { displayed_spread, scroller } = withPageStrip({ spread_count: 5, position })

      position.value = 37
      await nextTick()

      expect(displayed_spread.value).toBe(3)
      expect(scroller.value.scrollLeft).toBe(3 * 300)
    })

    test('a word past the last spread shows the last spread', async () => {
      const position = ref(0)
      const { displayed_spread, scroller } = withPageStrip({ spread_count: 3, position })

      position.value = 999
      await nextTick()

      expect(displayed_spread.value).toBe(2)
      expect(scroller.value.scrollLeft).toBe(2 * 300)
    })

    test('a word before the first spread shows the first spread', async () => {
      const position = ref(10)
      const keys = ref(keysFor(3, 2))
      const { displayed_spread } = withPageStrip({ spread_keys: keys, position })

      position.value = 5
      await nextTick()

      expect(displayed_spread.value).toBe(0)
    })

    test('a word on the shown spread moves nothing', async () => {
      const position = ref(10)
      const { displayed_spread, scroller } = withPageStrip({ spread_count: 3, position })
      await nextTick()
      const offset = scroller.value.scrollLeft

      position.value = 17
      await nextTick()

      expect(displayed_spread.value).toBe(1)
      expect(scroller.value.scrollLeft).toBe(offset)
    })
  })

  describe('goTo — reduced motion / multi-step jumps use jumpTo, not slide', () => {
    test('a multi-step jump sets scrollLeft directly without slideScroller', async () => {
      const position = ref(0)
      const { displayed_spread, scroller } = withPageStrip({
        spread_count: 5,
        position
      })

      position.value = 30
      await nextTick()

      expect(mockSlideScroller).not.toHaveBeenCalled()
      expect(displayed_spread.value).toBe(3)
      expect(scroller.value.scrollLeft).toBe(3 * 300)
    })

    test('reduced motion uses jumpTo even for a single-step move', async () => {
      mockUseMotionStore.mockReturnValue({ prefers_reduced_motion: true })
      const position = ref(0)
      const { displayed_spread } = withPageStrip({ spread_count: 3, position })

      position.value = 10
      await nextTick()

      expect(mockSlideScroller).not.toHaveBeenCalled()
      expect(displayed_spread.value).toBe(1)
    })
  })

  describe('goTo — a single-step move under full motion slides', () => {
    test('calls slideScroller and updates displayed_spread once it settles', async () => {
      const position = ref(0)
      const { displayed_spread } = withPageStrip({ spread_count: 3, position })

      position.value = 10
      await nextTick()

      expect(mockSlideScroller).toHaveBeenCalledOnce()
      expect(displayed_spread.value).toBe(1)
    })
  })

  describe('earlier spreads laid out ahead of the shown one', () => {
    test('keep the shown spread under the reader by moving the offset with it', async () => {
      const keys = ref(keysFor(3, 2))
      const position = ref(30)
      const el = makeScroller()
      const { displayed_spread, scroller, onTurn } = withPageStrip({
        scroller_el: el,
        spread_keys: keys,
        position
      })
      await nextTick()
      expect(displayed_spread.value).toBe(1)
      expect(scroller.value.scrollLeft).toBe(300)

      keys.value = keysFor(5)
      await nextTick()

      expect(displayed_spread.value).toBe(3)
      expect(scroller.value.scrollLeft).toBe(3 * 300)
      expect(mockSlideScroller).not.toHaveBeenCalled()
      expect(onTurn).not.toHaveBeenCalled()
    })

    test("re-aim an in-flight slide at its spread's new place", async () => {
      let capturedOnDone
      mockSlideScroller.mockImplementation((_el, _to, onDone) => {
        capturedOnDone = onDone
        return vi.fn()
      })

      const keys = ref(keysFor(4, 1))
      const position = ref(10)
      const el = makeScroller(0)
      const { displayed_spread } = withPageStrip({ scroller_el: el, spread_keys: keys, position })

      position.value = 20
      await nextTick()
      expect(mockSlideScroller).toHaveBeenCalledOnce()

      keys.value = keysFor(5)
      await nextTick()

      expect(mockSlideScroller).toHaveBeenCalledTimes(2)
      const [, to] = mockSlideScroller.mock.calls[1]
      expect(to).toBe(2 * 300)

      capturedOnDone()
      expect(displayed_spread.value).toBe(2)
    })
  })
})

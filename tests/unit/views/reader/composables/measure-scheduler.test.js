import { describe, test, expect, afterEach, vi } from 'vite-plus/test'
import { createApp, ref, shallowRef } from 'vue'
import { useMeasureScheduler } from '@/views/reader/composables/measure-scheduler'

vi.useFakeTimers()

let app = null

afterEach(() => {
  app?.unmount()
  app = null
  vi.clearAllTimers()
  vi.unstubAllGlobals()
})

function withScheduler({
  total = 20,
  anchor = 10,
  width = 600,
  with_host = true,
  measured = [],
  measureParagraph
} = {}) {
  let result

  const map = new Map(measured.map((position) => [position, {}]))
  const anchor_ref = ref(anchor)
  const width_ref = ref(width)
  const measure_host = shallowRef(with_host ? document.createElement('div') : null)
  const measured_order = []

  const measure =
    measureParagraph ??
    ((_host, position) => {
      map.set(position, {})
      return true
    })

  const host = createApp({
    setup() {
      result = useMeasureScheduler({
        measure_host,
        width: width_ref,
        anchor_paragraph: anchor_ref,
        targetMap: () => map,
        targetTotal: () => total,
        measureParagraph: (el, position) => {
          measured_order.push(position)
          return measure(el, position)
        },
        commitIfWhole: () => map.size >= total
      })
      return () => null
    }
  })

  host.mount(document.createElement('div'))
  app = host

  return { ...result, map, anchor_ref, width_ref, measured_order }
}

describe('useMeasureScheduler', () => {
  describe('target choice', () => {
    test('batches the anchor first, then alternates ahead and behind', () => {
      const { batch, fillBatch } = withScheduler({ total: 20, anchor: 10 })

      fillBatch()

      expect(batch.value).toEqual([10, 11, 9, 12, 8, 13, 7, 14, 6, 15, 5, 16])
    })

    test('skips paragraphs already measured at this width', () => {
      const { batch, fillBatch } = withScheduler({ total: 20, anchor: 10, measured: [10, 11, 9] })

      fillBatch()

      expect(batch.value).toEqual([12, 8, 13, 7, 14, 6, 15, 5, 16, 4, 17, 3])
    })

    test('an anchor at the start only ripples forward', () => {
      const { batch, fillBatch } = withScheduler({ total: 20, anchor: 0 })

      fillBatch()

      expect(batch.value).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
    })

    test('an anchor at the end only ripples backward', () => {
      const { batch, fillBatch } = withScheduler({ total: 20, anchor: 19 })

      fillBatch()

      expect(batch.value).toEqual([19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8])
    })

    test('an out-of-range anchor clamps to the book', () => {
      const { batch, fillBatch } = withScheduler({ total: 20, anchor: 500 })

      fillBatch()

      expect(batch.value[0]).toBe(19)
    })

    test('a book smaller than the batch yields every paragraph once', () => {
      const { batch, fillBatch } = withScheduler({ total: 4, anchor: 1 })

      fillBatch()

      expect(batch.value).toEqual([1, 2, 0, 3])
    })

    test('an empty book yields an empty batch', () => {
      const { batch, fillBatch } = withScheduler({ total: 0, anchor: 0 })

      fillBatch()

      expect(batch.value).toEqual([])
    })

    test('a fully measured book yields an empty batch', () => {
      const { batch, fillBatch } = withScheduler({ total: 3, anchor: 1, measured: [0, 1, 2] })

      fillBatch()

      expect(batch.value).toEqual([])
    })

    test('re-prioritises around a new anchor on the next fill', () => {
      const { batch, fillBatch, anchor_ref } = withScheduler({ total: 40, anchor: 5 })
      fillBatch()
      expect(batch.value[0]).toBe(5)

      anchor_ref.value = 30
      fillBatch()

      expect(batch.value.slice(0, 3)).toEqual([30, 31, 29])
    })

    test('clearBatch empties the batch', () => {
      const { batch, fillBatch, clearBatch } = withScheduler()
      fillBatch()

      clearBatch()

      expect(batch.value).toEqual([])
    })
  })

  describe('idle scheduling fallback', () => {
    test('measures a single paragraph per timer tick', () => {
      const { fillBatch, pump, measured_order } = withScheduler({ total: 20, anchor: 10 })
      fillBatch()

      pump()
      expect(measured_order).toEqual([])

      vi.advanceTimersByTime(16)
      expect(measured_order).toEqual([10])

      vi.advanceTimersByTime(16)
      expect(measured_order).toEqual([10, 11])
    })

    test('refills the batch once it has all been measured and keeps pumping', () => {
      const { batch, fillBatch, pump, measured_order } = withScheduler({ total: 14, anchor: 0 })
      fillBatch()
      expect(batch.value).toHaveLength(12)

      pump()
      vi.advanceTimersByTime(16 * 12)
      expect(measured_order).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
      expect(batch.value).toEqual([12, 13])

      vi.advanceTimersByTime(16 * 2)
      expect(measured_order.slice(12)).toEqual([12, 13])
    })

    test('stops pumping once the book is whole', () => {
      const { fillBatch, pump, measured_order } = withScheduler({ total: 2, anchor: 0 })
      fillBatch()

      pump()
      vi.advanceTimersByTime(16 * 10)

      expect(measured_order).toEqual([0, 1])
      expect(vi.getTimerCount()).toBe(0)
    })

    test('stops the batch loop when a paragraph cannot be measured yet', () => {
      const { fillBatch, pump, measured_order } = withScheduler({
        total: 20,
        anchor: 10,
        measureParagraph: () => false
      })
      fillBatch()

      pump()
      vi.advanceTimersByTime(16)

      expect(measured_order).toEqual([10])
    })

    test('measures nothing while the measure host is absent', () => {
      const { fillBatch, pump, measured_order } = withScheduler({ with_host: false })
      fillBatch()

      pump()
      vi.advanceTimersByTime(16 * 3)

      expect(measured_order).toEqual([])
      expect(vi.getTimerCount()).toBe(0)
    })

    test('measures nothing at a zero width', () => {
      const { fillBatch, pump, measured_order } = withScheduler({ width: 0 })
      fillBatch()

      pump()
      vi.advanceTimersByTime(16 * 3)

      expect(measured_order).toEqual([])
    })

    test('cancel drops the pending tick', () => {
      const { fillBatch, pump, cancel, measured_order } = withScheduler()
      fillBatch()
      pump()

      cancel()
      vi.advanceTimersByTime(16 * 3)

      expect(measured_order).toEqual([])
    })

    test('unmounting drops the pending tick', () => {
      const { fillBatch, pump, measured_order } = withScheduler()
      fillBatch()
      pump()

      app.unmount()
      app = null
      vi.advanceTimersByTime(16 * 3)

      expect(measured_order).toEqual([])
    })
  })

  describe('requestIdleCallback path', () => {
    test('measures the whole batch in one tick while the deadline has time left', () => {
      const ric = vi.fn((run) => {
        setTimeout(() => run({ timeRemaining: () => 50 }), 0)
        return 7
      })
      vi.stubGlobal('requestIdleCallback', ric)
      vi.stubGlobal('cancelIdleCallback', vi.fn())
      const { fillBatch, pump, measured_order } = withScheduler({ total: 20, anchor: 10 })
      fillBatch()

      pump()
      vi.advanceTimersByTime(0)

      expect(ric).toHaveBeenCalledWith(expect.any(Function), { timeout: 500 })
      expect(measured_order).toEqual([10, 11, 9, 12, 8, 13, 7, 14, 6, 15, 5, 16])
    })

    test('yields after one paragraph when the deadline is nearly spent', () => {
      vi.stubGlobal('requestIdleCallback', (run) => {
        setTimeout(() => run({ timeRemaining: () => 1 }), 0)
        return 1
      })
      vi.stubGlobal('cancelIdleCallback', vi.fn())
      const { fillBatch, pump, measured_order } = withScheduler({ total: 20, anchor: 10 })
      fillBatch()

      pump()
      vi.advanceTimersByTime(0)

      expect(measured_order).toEqual([10])
    })

    test('cancel hands the idle handle back to cancelIdleCallback', () => {
      const cic = vi.fn()
      vi.stubGlobal('requestIdleCallback', () => 42)
      vi.stubGlobal('cancelIdleCallback', cic)
      const { pump, cancel } = withScheduler()

      pump()
      cancel()

      expect(cic).toHaveBeenCalledWith(42)
    })

    test('a callback that fires after unmount measures nothing', () => {
      let fire = null
      vi.stubGlobal('requestIdleCallback', (run) => {
        fire = run
        return 1
      })
      vi.stubGlobal('cancelIdleCallback', vi.fn())
      const { fillBatch, pump, measured_order } = withScheduler()
      fillBatch()
      pump()

      app.unmount()
      app = null
      fire({ timeRemaining: () => 50 })

      expect(measured_order).toEqual([])
    })
  })
})

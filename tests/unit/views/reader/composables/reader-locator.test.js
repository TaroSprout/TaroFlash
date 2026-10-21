import { describe, test, expect, afterEach } from 'vite-plus/test'
import { createApp, nextTick, ref } from 'vue'
import { useReaderLocator } from '@/views/reader/composables/reader-locator'

let app = null

afterEach(() => {
  app?.unmount()
  app = null
})

// Spreads of ten words laid out over [lo, hi]; nothing outside is laid out.
function withLocator({ lo = 0, hi = 99 } = {}) {
  const laid_out = ref({ lo, hi })
  let result

  const host = createApp({
    setup() {
      result = useReaderLocator({
        spreadStartOf: (word) => {
          const { lo, hi } = laid_out.value
          if (word < lo || word > hi) return undefined
          return Math.floor(word / 10) * 10
        }
      })
      return () => null
    }
  })

  host.mount(document.createElement('div'))
  app = host

  return { ...result, laid_out }
}

describe('useReaderLocator', () => {
  test('starts at the first word', () => {
    const { locator, fold_anchor } = withLocator()

    expect(locator.value).toBe(0)
    expect(fold_anchor.value).toBe(0)
  })

  test('moveTo moves the locator and ignores a negative word', () => {
    const { locator, moveTo } = withLocator()

    moveTo(42)
    expect(locator.value).toBe(42)

    moveTo(-1)
    expect(locator.value).toBe(42)
  })

  test('the fold anchor holds still while the locator stays on a laid-out page', async () => {
    const { fold_anchor, moveTo } = withLocator()

    moveTo(15)
    await nextTick()
    moveTo(37)
    await nextTick()

    expect(fold_anchor.value).toBe(0)
  })

  test('a locator moved off every laid-out page anchors the fold on itself', async () => {
    const { fold_anchor, moveTo } = withLocator({ lo: 0, hi: 99 })

    moveTo(250)
    await nextTick()

    expect(fold_anchor.value).toBe(250)
  })

  test('moving from one unlaid word to another re-anchors each time', async () => {
    const { fold_anchor, moveTo } = withLocator({ lo: 0, hi: 99 })

    moveTo(250)
    await nextTick()
    moveTo(400)
    await nextTick()

    expect(fold_anchor.value).toBe(400)
  })

  test('a re-measure that empties the pages anchors on the spread that held the locator', async () => {
    const { fold_anchor, moveTo, laid_out } = withLocator({ lo: 0, hi: 99 })

    moveTo(37)
    await nextTick()

    laid_out.value = { lo: 0, hi: -1 }
    await nextTick()

    expect(fold_anchor.value).toBe(30)
  })

  test('a locator moved before mount anchors the fold once mounted', () => {
    let result
    const host = createApp({
      setup() {
        result = useReaderLocator({ spreadStartOf: () => undefined })
        result.moveTo(12)
        return () => null
      }
    })
    host.mount(document.createElement('div'))
    app = host

    expect(result.fold_anchor.value).toBe(12)
  })
})

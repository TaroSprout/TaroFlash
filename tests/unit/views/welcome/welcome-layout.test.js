import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { createApp, ref } from 'vue'
import {
  welcomeWidthKey,
  welcomeHeightKey,
  useWelcomeWidth,
  useWelcomeHeight
} from '@/views/welcome/welcome-layout'

const { fromXl, fromSm, shortHeight, useColumnWidthMock } = vi.hoisted(() => ({
  fromXl: { value: null },
  fromSm: { value: null },
  shortHeight: { value: null },
  useColumnWidthMock: vi.fn()
}))

vi.mock('@/composables/ui/column-width', () => ({ useColumnWidth: useColumnWidthMock }))

vi.mock('@/composables/ui/media-query', () => ({
  useMatchMedia: (query) => (query === 'h<md' ? shortHeight.value : ref(false))
}))

import { provideWelcomeLayout } from '@/views/welcome/welcome-layout'

// ── Helpers ────────────────────────────────────────────────────────────────────

const root = ref(null)

function withProvideLayout(composable) {
  let result
  const app = createApp({
    setup() {
      result = composable(root)
      return () => {}
    }
  })
  app.mount(document.createElement('div'))
  return [result, app]
}

// ── Setup ──────────────────────────────────────────────────────────────────────

const atLeastRefs = {}

beforeEach(() => {
  atLeastRefs['--column-content-xl'] = ref(true)
  atLeastRefs['--column-content-sm'] = ref(true)
  shortHeight.value = ref(false)
  useColumnWidthMock.mockReset()
  useColumnWidthMock.mockImplementation(() => ({ atLeast: (token) => atLeastRefs[token] }))
})

function setTier({ xl, sm }) {
  atLeastRefs['--column-content-xl'].value = xl
  atLeastRefs['--column-content-sm'].value = sm
}

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('provideWelcomeLayout', () => {
  describe('width computed', () => {
    test('measures the content column of the root element', () => {
      withProvideLayout(provideWelcomeLayout)[1].unmount()
      expect(useColumnWidthMock).toHaveBeenCalledWith(root, 'content')
    })

    test('is "desktop" when the content column reaches the xl token', () => {
      setTier({ xl: true, sm: true })
      const [{ width }, app] = withProvideLayout(provideWelcomeLayout)
      expect(width.value).toBe('desktop')
      app.unmount()
    })

    test('is "tablet" below the xl token but at the sm token', () => {
      setTier({ xl: false, sm: true })
      const [{ width }, app] = withProvideLayout(provideWelcomeLayout)
      expect(width.value).toBe('tablet')
      app.unmount()
    })

    test('is "mobile" below the sm token', () => {
      setTier({ xl: false, sm: false })
      const [{ width }, app] = withProvideLayout(provideWelcomeLayout)
      expect(width.value).toBe('mobile')
      app.unmount()
    })

    test('updates reactively when the xl threshold flips', () => {
      setTier({ xl: true, sm: true })
      const [{ width }, app] = withProvideLayout(provideWelcomeLayout)
      expect(width.value).toBe('desktop')

      atLeastRefs['--column-content-xl'].value = false
      expect(width.value).toBe('tablet')
      app.unmount()
    })

    test('updates reactively when the sm threshold flips', () => {
      setTier({ xl: false, sm: true })
      const [{ width }, app] = withProvideLayout(provideWelcomeLayout)
      expect(width.value).toBe('tablet')

      atLeastRefs['--column-content-sm'].value = false
      expect(width.value).toBe('mobile')
      app.unmount()
    })
  })

  // ── height axis ───────────────────────────────────────────────

  describe('height computed', () => {
    test('is "tall" when viewport height is at/above md', () => {
      shortHeight.value.value = false
      const [{ height }, app] = withProvideLayout(provideWelcomeLayout)
      expect(height.value).toBe('tall')
      app.unmount()
    })

    test('is "short" when viewport height is below md', () => {
      shortHeight.value.value = true
      const [{ height }, app] = withProvideLayout(provideWelcomeLayout)
      expect(height.value).toBe('short')
      app.unmount()
    })

    test('height updates reactively when the height query changes', () => {
      shortHeight.value.value = false
      const [{ height }, app] = withProvideLayout(provideWelcomeLayout)
      expect(height.value).toBe('tall')

      shortHeight.value.value = true
      expect(height.value).toBe('short')
      app.unmount()
    })
  })

  // ── return shape ──────────────────────────────────────────────

  describe('return shape', () => {
    test('returns both width and height computed refs', () => {
      const [result, app] = withProvideLayout(provideWelcomeLayout)
      expect(result).toHaveProperty('width')
      expect(result).toHaveProperty('height')
      expect(typeof result.width.value).toBe('string')
      expect(typeof result.height.value).toBe('string')
      app.unmount()
    })

    test('width and height are independent axes', () => {
      setTier({ xl: false, sm: true })
      shortHeight.value.value = false
      const [{ width, height }, app] = withProvideLayout(provideWelcomeLayout)
      expect(width.value).toBe('tablet')
      expect(height.value).toBe('tall')
      app.unmount()
    })

    test('mobile width and short height are independent', () => {
      setTier({ xl: false, sm: false })
      shortHeight.value.value = true
      const [{ width, height }, app] = withProvideLayout(provideWelcomeLayout)
      expect(width.value).toBe('mobile')
      expect(height.value).toBe('short')
      app.unmount()
    })
  })
})

// ── useWelcomeWidth / useWelcomeHeight inject helpers ──────────────────────────

describe('useWelcomeWidth', () => {
  test('returns the injected width computed ref', () => {
    let injected
    const app = createApp({
      setup() {
        const [{ width }] = [{ width: ref('desktop') }]
        injected = useWelcomeWidth()
        return () => {}
      }
    })

    // Provide the key manually so inject resolves.
    app.provide(welcomeWidthKey, ref('tablet'))
    app.mount(document.createElement('div'))

    expect(injected?.value).toBe('tablet')
    app.unmount()
  })
})

describe('useWelcomeHeight', () => {
  test('returns the injected height computed ref', () => {
    let injected
    const app = createApp({
      setup() {
        injected = useWelcomeHeight()
        return () => {}
      }
    })

    app.provide(welcomeHeightKey, ref('short'))
    app.mount(document.createElement('div'))

    expect(injected?.value).toBe('short')
    app.unmount()
  })
})

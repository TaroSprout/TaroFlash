import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { createApp, h, nextTick, ref } from 'vue'

const { tokens, useColumnWidthMock } = vi.hoisted(() => ({
  tokens: {},
  useColumnWidthMock: vi.fn()
}))

vi.mock('@/composables/ui/column-width', () => ({ useColumnWidth: useColumnWidthMock }))

import {
  injectReaderLayout,
  readerLayoutKey,
  useReaderLayout
} from '@/views/reader/composables/reader-layout'
import { useReaderPrefs } from '@/views/reader/composables/reader-prefs'

let app

function host(setup) {
  app = createApp({
    setup() {
      setup()
      return () => null
    }
  })
  app.mount(document.createElement('div'))
}

function setReaderWidth(px) {
  tokens['--column-reader-sm'].value = px >= 584
  tokens['--column-reader-md'].value = px >= 776
  tokens['--column-reader-lg'].value = px >= 928
}

function mountReader({ width = ref(1000), height = ref(800) } = {}) {
  const el = ref(null)
  let layout

  host(() => {
    layout = useReaderLayout({ width, height, el })
  })

  return { layout, width, height, el }
}

beforeEach(() => {
  localStorage.clear()
  useReaderPrefs().text_size.value = 'medium'
  tokens['--column-reader-sm'] = ref(false)
  tokens['--column-reader-md'] = ref(false)
  tokens['--column-reader-lg'] = ref(false)
  useColumnWidthMock.mockReset()
  useColumnWidthMock.mockImplementation(() => ({ atLeast: (token) => tokens[token] }))
})

afterEach(() => {
  app?.unmount()
  app = undefined
})

describe('useReaderLayout', () => {
  test('measures the reader column of the element it is given', () => {
    const { el } = mountReader()

    expect(useColumnWidthMock).toHaveBeenCalledWith(el, 'reader')
  })

  test.each([
    [400, 'phone', 20],
    [600, 'phone', 56],
    [800, 'desktop', 56],
    [1000, 'desktop', 80]
  ])('a %ipx reader column reads as a %s with a %ipx outer margin', (px, mode, margin) => {
    setReaderWidth(px)
    const { layout } = mountReader()

    expect(layout.value.mode).toBe(mode)
    expect(layout.value.primary_padding.left).toBe(margin)
  })

  test.each([
    [583, 20],
    [584, 56],
    [927, 56],
    [928, 80]
  ])(
    'a %ipx reader column takes a %ipx outer margin: the screen steps exactly at the tokens',
    (px, margin) => {
      setReaderWidth(px)
      const { layout } = mountReader()

      expect(layout.value.primary_padding.left).toBe(margin)
    }
  )

  test('the md token alone splits phone from desktop', () => {
    setReaderWidth(775)
    expect(mountReader().layout.value.mode).toBe('phone')
    app.unmount()

    setReaderWidth(776)
    expect(mountReader().layout.value.mode).toBe('desktop')
  })

  test('the screen follows a token change only once the viewport size commits', async () => {
    setReaderWidth(1000)
    const width = ref(1000)
    const { layout } = mountReader({ width })
    expect(layout.value.primary_padding.left).toBe(80)

    setReaderWidth(400)
    await nextTick()
    expect(layout.value.primary_padding.left).toBe(80)

    width.value = 400
    expect(layout.value.primary_padding.left).toBe(20)
  })

  test('reads width and height from a getter as well as a ref', () => {
    setReaderWidth(1000)
    let committed = 1000
    const el = ref(null)
    let layout

    host(() => {
      layout = useReaderLayout({ width: () => committed, height: () => 800, el })
    })

    expect(layout.value.page_width).toBeGreaterThan(0)
    expect(layout.value.two_page).toBe(true)
  })

  test('follows the text size preference', () => {
    setReaderWidth(1000)
    const { layout } = mountReader()
    const medium = layout.value.type.size

    useReaderPrefs().text_size.value = 'large'

    expect(layout.value.type.size).toBeGreaterThan(medium)
  })

  test('provides the layout to everything under it', () => {
    setReaderWidth(1000)
    let layout
    let injected

    const Child = {
      setup() {
        injected = injectReaderLayout()
        return () => null
      }
    }

    app = createApp({
      setup() {
        layout = useReaderLayout({ width: ref(1000), height: ref(800), el: ref(null) })
        return () => h(Child)
      }
    })
    app.mount(document.createElement('div'))

    expect(injected).toBe(layout)
  })
})

describe('injectReaderLayout', () => {
  test('outside a reader it reads as a phone with no viewport', () => {
    let layout

    host(() => {
      layout = injectReaderLayout()
    })

    expect(layout.value.mode).toBe('phone')
    expect(layout.value.two_page).toBe(false)
    expect(layout.value.page_width).toBe(0)
  })

  test('outside a reader it still follows the text size preference', () => {
    let layout

    host(() => {
      layout = injectReaderLayout()
    })
    const medium = layout.value.type.size
    useReaderPrefs().text_size.value = 'large'

    expect(layout.value.type.size).toBeGreaterThan(medium)
  })
})

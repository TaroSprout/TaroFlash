import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { createApp, h, nextTick, ref } from 'vue'
import { mountComposable } from '@tests/helpers/mount-composable'

const { tokens, layoutContext } = vi.hoisted(() => ({
  tokens: {},
  layoutContext: { answer: { value: null }, insets: { value: null } }
}))

vi.mock('@/layout-context', () => ({
  useLayoutContext: () => ({ answer: layoutContext.answer }),
  useSafeInsets: () => layoutContext.insets
}))

import { injectReaderLayout, useReaderLayout } from '@/views/reader/composables/reader-layout'
import { useReaderPrefs } from '@/views/reader/composables/reader-prefs'

let app

function setReaderWidth(px) {
  tokens['--column-reader-sm'].value = px >= 584
  tokens['--column-reader-md'].value = px >= 776
  tokens['--column-reader-lg'].value = px >= 928
}

function makeColumn() {
  return {
    width: ref(0),
    atLeast: vi.fn((token) => tokens[token])
  }
}

function mountReader({ width = ref(1000), height = ref(800), column = makeColumn() } = {}) {
  let layout

  app = mountComposable(() => {
    layout = useReaderLayout({ width, height, column })
  })

  return { layout, width, height, column }
}

beforeEach(() => {
  layoutContext.answer = ref({ layout_mode: 'bottom-dock' })
  layoutContext.insets = ref({ top: 0, right: 0, bottom: 0, left: 0 })
  localStorage.clear()
  useReaderPrefs().text_size.value = 'medium'
  tokens['--column-reader-sm'] = ref(false)
  tokens['--column-reader-md'] = ref(false)
  tokens['--column-reader-lg'] = ref(false)
})

afterEach(() => {
  app?.unmount()
  app = undefined
})

describe('useReaderLayout', () => {
  test('reads the reader breakpoints off the column it is given', () => {
    const { column } = mountReader()

    expect(column.atLeast).toHaveBeenCalledWith('--column-reader-sm')
    expect(column.atLeast).toHaveBeenCalledWith('--column-reader-md')
    expect(column.atLeast).toHaveBeenCalledWith('--column-reader-lg')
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
    let layout

    app = mountComposable(() => {
      layout = useReaderLayout({
        width: () => committed,
        height: () => 800,
        column: makeColumn()
      })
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
        layout = useReaderLayout({ width: ref(1000), height: ref(800), column: makeColumn() })
        return () => h(Child)
      }
    })
    app.mount(document.createElement('div'))

    expect(injected).toBe(layout)
  })
})

describe('useReaderLayout from the layout context', () => {
  test('a bottom-dock window keeps the full controls row in the page', () => {
    setReaderWidth(1000)

    expect(mountReader().layout.value.controls).toBe('full')
  })

  test('a side-dock window moves the controls to the dock, leaving only the scrubber', () => {
    setReaderWidth(1000)
    layoutContext.answer.value = { layout_mode: 'side-dock' }

    expect(mountReader().layout.value.controls).toBe('scrubber')
  })

  test('before the first measurement the controls stay in the page', () => {
    setReaderWidth(1000)
    layoutContext.answer.value = null

    expect(mountReader().layout.value.controls).toBe('full')
  })

  test('follows the window switching to the side dock', () => {
    setReaderWidth(1000)
    const { layout } = mountReader()

    layoutContext.answer.value = { layout_mode: 'side-dock' }

    expect(layout.value.controls).toBe('scrubber')
  })

  test('the bottom safe-area inset trims the padding below the dock', () => {
    setReaderWidth(1000)
    layoutContext.insets.value = { top: 0, right: 0, bottom: 34, left: 0 }

    expect(mountReader().layout.value.primary_padding.bottom).toBe(46)
  })

  test('without measured insets the dock keeps the whole page gap below it', () => {
    setReaderWidth(1000)
    layoutContext.insets.value = null

    expect(mountReader().layout.value.primary_padding.bottom).toBe(80)
  })

  test('follows the inset changing', () => {
    setReaderWidth(1000)
    const { layout } = mountReader()

    layoutContext.insets.value = { top: 0, right: 0, bottom: 20, left: 0 }

    expect(layout.value.primary_padding.bottom).toBe(60)
  })
})

describe('injectReaderLayout', () => {
  test('outside a reader it reads as a phone with no viewport', () => {
    let layout

    app = mountComposable(() => {
      layout = injectReaderLayout()
    })

    expect(layout.value.mode).toBe('phone')
    expect(layout.value.two_page).toBe(false)
    expect(layout.value.page_width).toBe(0)
  })

  test('outside a reader it still follows the text size preference', () => {
    let layout

    app = mountComposable(() => {
      layout = injectReaderLayout()
    })
    const medium = layout.value.type.size
    useReaderPrefs().text_size.value = 'large'

    expect(layout.value.type.size).toBeGreaterThan(medium)
  })
})

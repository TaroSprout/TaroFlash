import { describe, test, expect, afterEach, beforeEach, vi } from 'vite-plus/test'
import { defineComponent, h, ref, useTemplateRef } from 'vue'
import { mount } from '@vue/test-utils'
import { settleFrames } from '@tests/helpers/settle'

const { layoutContext } = vi.hoisted(() => ({
  layoutContext: { answer: { value: null }, insets: { value: null } }
}))

vi.mock('@/layout-context', async (importOriginal) => ({
  ...(await importOriginal()),
  useLayoutContext: () => ({ answer: layoutContext.answer }),
  useSafeInsets: () => layoutContext.insets
}))

import { useColumnWidth } from '@/layout-context'
import { useReaderFrame } from '@/views/reader/composables/reader-frame'
import { useReaderPrefs } from '@/views/reader/composables/reader-prefs'

let wrapper
let hosts = []

beforeEach(() => {
  layoutContext.answer = ref({ layout_mode: 'bottom-dock' })
  layoutContext.insets = ref({ top: 0, right: 0, bottom: 0, left: 0 })
  localStorage.clear()
  useReaderPrefs().text_size.value = 'medium'
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  hosts.forEach((host) => host.remove())
  hosts = []
})

function mountFrame({ width = 1000, height = 700 } = {}) {
  const result = {}

  const Child = defineComponent({
    setup() {
      result.reader_column = useColumnWidth('reader')
      return () => h('div')
    }
  })

  const Frame = defineComponent({
    setup() {
      const viewport = useTemplateRef('viewport')
      result.frame = useReaderFrame({
        viewport,
        layers: () => [],
        phase: () => 'ready'
      })
      return () =>
        h(
          'section',
          {
            ref: 'reader-column',
            style: { width: `${width}px`, height: `${height}px`, display: 'flex' }
          },
          [h('div', { ref: 'viewport', style: { flex: '1' } }), h(Child)]
        )
    }
  })

  const target = document.createElement('div')
  document.body.appendChild(target)
  hosts.push(target)
  wrapper = mount(Frame, { attachTo: target })

  return result
}

describe('useReaderFrame', () => {
  test('registers the reader-column element as the reader column for descendants', async () => {
    const { reader_column } = mountFrame({ width: 1000 })
    await settleFrames()

    expect(reader_column.width.value).toBe(1000)
  })

  test('derives the layout from that column: a wide column reads as a two-page desktop', async () => {
    const { frame } = mountFrame({ width: 1100 })
    await settleFrames()
    await settleFrames()

    expect(frame.layout.value.mode).not.toBe('phone')
    expect(frame.layout.value.two_page).toBe(true)
  })

  test('derives the layout from that column: a narrow column reads as a phone', async () => {
    const { frame } = mountFrame({ width: 360 })
    await settleFrames()
    await settleFrames()

    expect(frame.layout.value.mode).toBe('phone')
    expect(frame.layout.value.two_page).toBe(false)
  })

  test('returns the resize freeze state alongside the layout', async () => {
    const { frame } = mountFrame()
    await settleFrames()

    expect(frame.stage.value).toBeDefined()
    expect(frame.viewport_width.value).toBeGreaterThan(0)
    expect(frame.viewport_height.value).toBeGreaterThan(0)
  })
})

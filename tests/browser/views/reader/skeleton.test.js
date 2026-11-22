import '@/styles/main.css'
import { describe, test, expect, afterEach, beforeEach, vi } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { settleFrames } from '@tests/helpers/settle'
import { page } from 'vite-plus/test/browser/context'
import { computed, defineComponent, h, ref, useTemplateRef } from 'vue'
const { layoutContext } = vi.hoisted(() => ({
  layoutContext: { answer: { value: null }, insets: { value: null } }
}))

vi.mock('@/layout-context', async (importOriginal) => ({
  ...(await importOriginal()),
  useLayoutContext: () => ({ answer: layoutContext.answer }),
  useSafeInsets: () => layoutContext.insets
}))

import { provideColumn } from '@/layout-context'
import ReaderSkeleton from '@/views/reader/skeleton.vue'
import { readerLayoutKey } from '@/views/reader/composables/reader-layout'
import { readerLayout } from '@/utils/reader/layout'

let wrapper
let hosts = []

beforeEach(() => {
  layoutContext.answer = ref({ layout_mode: 'bottom-dock' })
  layoutContext.insets = ref({ top: 0, right: 0, bottom: 0, left: 0 })
})

afterEach(() => {
  wrapper?.unmount()
  hosts.forEach((host) => host.remove())
  hosts = []
})

async function mountIn(width, gutter = 0) {
  const host = document.createElement('div')
  host.style.cssText = `width: ${width}px; --header-height: 0px; --content-padding: ${gutter}px`
  document.body.appendChild(host)
  hosts.push(host)
  wrapper = mount(ReaderSkeleton, { attachTo: host })
  await settleFrames()
  return wrapper
}

describe('ReaderSkeleton', () => {
  test('wears the reader frame, so its viewport is the reader viewport', () => {
    const host = document.createElement('div')
    host.style.setProperty('--header-height', '80px')
    document.body.appendChild(host)
    hosts.push(host)
    wrapper = mount(ReaderSkeleton, { attachTo: host })

    const frame = wrapper.find('[data-testid="reader-skeleton"]').element

    expect(frame.getBoundingClientRect().height).toBe(window.innerHeight - 80)
  })

  test('draws nothing inside until its viewport is measured', () => {
    wrapper = mount(ReaderSkeleton)

    expect(wrapper.find('[data-testid="reader-skeleton__spread"]').exists()).toBe(false)
  })

  test('once measured, lays out a page with its band and the controls', async () => {
    await mountIn(400)

    const primary = wrapper.find('[data-testid="reader-skeleton__primary"]')
    expect(primary.element.style.width).toBe('400px')
    expect(primary.find('[data-testid="page-skeleton"]').exists()).toBe(true)
    expect(primary.find('[data-testid="band-skeleton"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="controls-skeleton"]').exists()).toBe(true)
  })

  test('holds the dock the page gap above the frame bottom, and the stacked times inside the dock', async () => {
    await mountIn(400)

    const dock = wrapper.find('[data-testid="controls-skeleton"]').element.parentElement
    const frame = wrapper.find('[data-testid="reader-skeleton"]').element
    const row = getComputedStyle(dock)
    expect(row.height).toBe(getComputedStyle(frame).getPropertyValue('--reader-controls-h'))
    expect(row.marginBottom).toBe(
      getComputedStyle(frame).getPropertyValue('--reader-controls-foot')
    )
    expect(row.marginBottom).not.toBe('0px')
    expect(getComputedStyle(dock.parentElement).paddingBottom).toBe('32px')
  })

  test('in the side dock the skeleton draws only the track, one rem tall, times stacked', async () => {
    layoutContext.answer.value = { layout_mode: 'side-dock' }
    await mountIn(400)

    const controls = wrapper.find('[data-testid="controls-skeleton"]').element
    expect(controls.children).toHaveLength(1)
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
    expect(getComputedStyle(controls.parentElement).height).toBe(`${rem}px`)
    expect(wrapper.find('[data-testid="controls-skeleton__labels"]').exists()).toBe(true)
  })

  describe('on a phone on its side', () => {
    afterEach(() => page.viewport(414, 896))

    test('adds no side padding on a short window, so two pages fit', async () => {
      // A Duo open beside its 107px safe area: the app gets 783 × 626.
      await page.viewport(783, 626)
      await mountIn(783, 56)

      const frame = wrapper.find('[data-testid="reader-skeleton"]').element
      expect(getComputedStyle(frame).paddingLeft).toBe('0px')
      expect(wrapper.find('[data-testid="reader-skeleton__secondary"]').exists()).toBe(true)
    })

    test('adds no side padding of its own on a window tall enough not to be compact', async () => {
      await page.viewport(783, 900)
      await mountIn(783, 56)

      const frame = wrapper.find('[data-testid="reader-skeleton"]').element
      expect(getComputedStyle(frame).paddingLeft).toBe('0px')
    })
  })

  describe('column ownership', () => {
    test('without a reader it is its own reader column', () => {
      wrapper = mount(ReaderSkeleton)

      expect(wrapper.find('[data-testid="reader-skeleton"]').attributes('data-column')).toBe(
        'reader'
      )
    })

    test('inside a reader it leaves the column to the reader', () => {
      const layout = computed(() =>
        readerLayout({ width: 1000, height: 800, screen: 'lg', text_size: 'medium' })
      )
      wrapper = mount(ReaderSkeleton, { global: { provide: { [readerLayoutKey]: layout } } })

      expect(wrapper.find('[data-testid="reader-skeleton"]').attributes('data-column')).toBe(
        undefined
      )
    })

    test('without a reader it measures itself as the reader column and lays out a spread', async () => {
      await mountIn(1000)

      expect(wrapper.find('[data-testid="reader-skeleton__spread"]').exists()).toBe(true)
    })

    test('inside a reader it lays its pages out from the reader layout and the reader column', async () => {
      const layout = computed(() =>
        readerLayout({ width: 1000, height: 800, screen: 'lg', text_size: 'medium' })
      )
      const ReaderHost = defineComponent({
        setup() {
          const column = useTemplateRef('reader-column')
          provideColumn(column, 'reader')
          return () =>
            h(
              'div',
              { ref: 'reader-column', style: 'width: 1000px; --header-height: 0px' },
              h(ReaderSkeleton)
            )
        }
      })
      const host = document.createElement('div')
      document.body.appendChild(host)
      hosts.push(host)
      wrapper = mount(ReaderHost, {
        attachTo: host,
        global: { provide: { [readerLayoutKey]: layout } }
      })
      await settleFrames()

      const primary = wrapper.find('[data-testid="reader-skeleton__primary"]')
      expect(primary.element.style.width).toBe(`${layout.value.page_width}px`)
      expect(wrapper.find('[data-testid="reader-skeleton__secondary"]').exists()).toBe(true)
    })

    test('inside a reader with no reader column provided, it draws no spread', async () => {
      const layout = computed(() =>
        readerLayout({ width: 1000, height: 800, screen: 'lg', text_size: 'medium' })
      )
      const host = document.createElement('div')
      host.style.cssText = 'width: 1000px; --header-height: 0px'
      document.body.appendChild(host)
      hosts.push(host)
      wrapper = mount(ReaderSkeleton, {
        attachTo: host,
        global: { provide: { [readerLayoutKey]: layout } }
      })
      await settleFrames()

      expect(wrapper.find('[data-testid="reader-skeleton__spread"]').exists()).toBe(false)
    })
  })
})

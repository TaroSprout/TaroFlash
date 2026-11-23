import '@/styles/main.css'

import { describe, test, expect, afterEach, vi } from 'vite-plus/test'
import { page } from 'vite-plus/test/browser/context'
import { mount } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import { createLayoutContext } from '@/layout-context/context'
import AppFrame from '@/layout-context/app-frame.vue'
import { focusContentArea } from '@/layout-context/content-focus'
import { measurementOf } from '@tests/helpers/layout-measurement'

let wrapper
let report

async function mountFrame(width, insets, extra_slots = {}) {
  createLayoutContext({
    start: (on_measure) => {
      report = on_measure
    },
    stop: () => {}
  })
  wrapper = mount(AppFrame, {
    attachTo: document.body,
    slots: {
      header: () => h('span', { 'data-testid': 'header-content' }),
      default: () => h('span', { 'data-testid': 'main-content' }),
      dock: () => h('span', { 'data-testid': 'dock-content' }),
      ...extra_slots
    }
  })
  report(measurementOf(width, insets))
  await nextTick()
  return wrapper
}

afterEach(async () => {
  wrapper?.unmount()
  wrapper = undefined
  await page.viewport(414, 896)
})

describe('AppFrame', () => {
  test('renders the header slot inside the header region', async () => {
    await mountFrame(800)

    const header = wrapper.find('[data-testid="app-frame__header"]')

    expect(header.find('[data-testid="header-content"]').exists()).toBe(true)
  })

  test('renders the default slot inside the content region', async () => {
    await mountFrame(800)

    const content = wrapper.find('[data-testid="app-frame__content"]')

    expect(content.find('[data-testid="main-content"]').exists()).toBe(true)
  })

  test('renders the dock slot inside the dock region', async () => {
    await mountFrame(800)

    const dock = wrapper.find('[data-testid="app-frame__dock"]')

    expect(dock.find('[data-testid="dock-content"]').exists()).toBe(true)
  })

  test('the dock region is a fixed full-viewport layer that lets pointer events through', async () => {
    await mountFrame(800, { right: 84 })
    const dock = wrapper.find('[data-testid="app-frame__dock"]').element
    const rect = dock.getBoundingClientRect()
    const style = getComputedStyle(dock)

    expect(style.position).toBe('fixed')
    expect(style.pointerEvents).toBe('none')
    expect(rect.width).toBe(window.innerWidth)
    expect(rect.height).toBe(window.innerHeight)
  })

  test('the dock region keeps the same full-viewport box on a bottom dock', async () => {
    await mountFrame(300)
    const rect = wrapper.find('[data-testid="app-frame__dock"]').element.getBoundingClientRect()

    expect(rect.width).toBe(window.innerWidth)
    expect(rect.height).toBe(window.innerHeight)
  })

  test('renders the page-scroll slot inside the page scroll wrapper', async () => {
    await mountFrame(800, undefined, {
      'page-scroll': () => h('span', { 'data-testid': 'page-scroll-content' })
    })

    const region = wrapper.find('[data-testid="app-frame__page-scroll"]')

    expect(region.find('[data-testid="page-scroll-content"]').exists()).toBe(true)
  })

  test('the page scroll wrapper sits inside the header region', async () => {
    await mountFrame(800)

    const header = wrapper.find('[data-testid="app-frame__header"]')

    expect(header.find('[data-testid="app-frame__page-scroll"]').exists()).toBe(true)
  })

  test('renders no scroll region when the page-scroll slot is empty', async () => {
    await mountFrame(800)

    expect(wrapper.find('[data-testid="page-scroll-region"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="app-frame__page-scroll"]').element.children).toHaveLength(0)
  })

  test.each([300, 800, 1400])(
    'the page scroll wrapper sits 10px from the viewport edge at width %i',
    async (width) => {
      await mountFrame(width)
      const region = wrapper.find('[data-testid="app-frame__page-scroll"]').element

      expect(getComputedStyle(region).right).toBe('10px')
    }
  )

  test('the content region is a main element with tabindex -1', async () => {
    await mountFrame(800)

    const content = wrapper.find('[data-testid="app-frame__content"]').element

    expect(content.tagName).toBe('MAIN')
    expect(content.getAttribute('tabindex')).toBe('-1')
  })

  test('the dock region stacks above the header region on a bottom dock', async () => {
    await mountFrame(300)

    const header_z = getComputedStyle(
      wrapper.find('[data-testid="app-frame__header"]').element
    ).zIndex
    const dock_z = getComputedStyle(wrapper.find('[data-testid="app-frame__dock"]').element).zIndex

    expect(Number(dock_z)).toBeGreaterThan(Number(header_z))
  })

  test('the header region stacks above the dock region on a side dock', async () => {
    await mountFrame(800)

    const header_z = getComputedStyle(
      wrapper.find('[data-testid="app-frame__header"]').element
    ).zIndex
    const dock_z = getComputedStyle(wrapper.find('[data-testid="app-frame__dock"]').element).zIndex

    expect(Number(header_z)).toBeGreaterThan(Number(dock_z))
  })

  test('the content region spans the full width and its column pads its sides by the content edges', async () => {
    await mountFrame(800)
    const main = wrapper.find('[data-testid="app-frame__content"]').element
    const content = wrapper.find('[data-testid="app-frame__column"]').element
    const frame = wrapper.find('[data-testid="app-frame"]').element

    expect(main.getBoundingClientRect().width).toBe(frame.getBoundingClientRect().width)
    expect(getComputedStyle(content).paddingLeft).toBe('28px')
    expect(getComputedStyle(content).paddingRight).toBe('135px')
  })

  test('the content column pads its sides by the content padding on a bottom dock', async () => {
    await mountFrame(300)
    const content = wrapper.find('[data-testid="app-frame__column"]').element

    expect(getComputedStyle(content).paddingLeft).toBe('14px')
    expect(getComputedStyle(content).paddingRight).toBe('14px')
  })

  test('the content column is centred by equal side padding on desktop only', async () => {
    await page.viewport(1800, 900)
    await mountFrame(1800)
    const content = wrapper.find('[data-testid="app-frame__column"]').element

    expect(getComputedStyle(content).paddingLeft).toBe('171px')
    expect(getComputedStyle(content).paddingRight).toBe('171px')
    expect(getComputedStyle(content).marginLeft).toBe('0px')

    report(measurementOf(800))

    await vi.waitFor(() => expect(getComputedStyle(content).paddingLeft).toBe('28px'))
  })

  test('the content column reserves the dock clearance as bottom padding on a bottom dock', async () => {
    await mountFrame(300)
    const content = wrapper.find('[data-testid="app-frame__column"]').element

    expect(parseFloat(getComputedStyle(content).paddingBottom)).toBe(69)
  })

  test('the content column reserves no bottom padding without a bottom dock', async () => {
    await mountFrame(800)
    const content = wrapper.find('[data-testid="app-frame__column"]').element

    expect(getComputedStyle(content).paddingBottom).toBe('0px')
  })

  test('the content column sits inside the clipping main, which carries no padding', async () => {
    await mountFrame(800)
    const main = wrapper.find('[data-testid="app-frame__content"]').element
    const column = main.querySelector('[data-column="content"]')

    expect(column).toBe(wrapper.find('[data-testid="app-frame__column"]').element)
    expect(getComputedStyle(main).overflow).toBe('clip')
    expect(getComputedStyle(main).paddingLeft).toBe('0px')
    expect(getComputedStyle(main).paddingRight).toBe('0px')
    expect(getComputedStyle(main).paddingBottom).toBe('0px')
  })

  describe('lane-bleed', () => {
    async function mountWithRow(width) {
      createLayoutContext({
        start: (on_measure) => {
          report = on_measure
        },
        stop: () => {}
      })
      wrapper = mount(AppFrame, {
        attachTo: document.body,
        slots: {
          default: () => [
            h('div', { 'data-testid': 'bleed-row', class: 'lane-bleed' }),
            h('div', { 'data-testid': 'plain-row' })
          ]
        }
      })
      report(measurementOf(width))
      await nextTick()
      return {
        content: getComputedStyle(wrapper.find('[data-testid="app-frame__column"]').element),
        row: getComputedStyle(wrapper.find('[data-testid="bleed-row"]').element),
        plain: getComputedStyle(wrapper.find('[data-testid="plain-row"]').element)
      }
    }

    test('side-dock: the row bleeds right by the content end and pads itself back by it', async () => {
      const { content, row } = await mountWithRow(800)
      const end = parseFloat(content.paddingRight)

      expect(end).toBeGreaterThan(0)
      expect(parseFloat(row.marginRight)).toBe(-end)
      expect(parseFloat(row.paddingRight)).toBe(end)
      expect(parseFloat(row.scrollPaddingRight)).toBe(end)
    })

    test('bottom-dock: the row neither bleeds nor pads', async () => {
      const { row, plain } = await mountWithRow(300)

      expect(row.marginRight).toBe('0px')
      expect(row.paddingRight).toBe('0px')
      expect(row.scrollPaddingRight).toBe(plain.scrollPaddingRight)
    })

    test('desktop: the row neither bleeds nor pads', async () => {
      const { row, plain } = await mountWithRow(1400)

      expect(row.marginRight).toBe('0px')
      expect(row.paddingRight).toBe('0px')
      expect(row.scrollPaddingRight).toBe(plain.scrollPaddingRight)
    })
  })
  test('registers the content area as the content focus target on mount', async () => {
    await mountFrame(800)

    focusContentArea()

    expect(document.activeElement).toBe(wrapper.find('[data-testid="app-frame__content"]').element)
  })
})

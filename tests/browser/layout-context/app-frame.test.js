import '@/styles/main.css'

import { describe, test, expect, afterEach, vi } from 'vite-plus/test'
import { page } from 'vite-plus/test/browser/context'
import { mount } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import { createLayoutContext } from '@/layout-context/context'
import AppFrame from '@/layout-context/app-frame.vue'
import { focusContentArea } from '@/layout-context/content-focus'
import { measurementOf } from '@tests/helpers/layout-measurement'
import { testidEl } from '@tests/helpers/testid-el'
import { slotStub } from '@tests/helpers/slot-stub'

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
      header: slotStub('header-content', undefined, 'span'),
      default: slotStub('main-content', undefined, 'span'),
      dock: slotStub('dock-content', undefined, 'span'),
      ...extra_slots
    }
  })
  report(measurementOf(width, insets))
  await nextTick()
  return wrapper
}

function zOf(region) {
  return Number(getComputedStyle(testidEl(wrapper, `app-frame__${region}`).element).zIndex)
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
      'page-scroll': slotStub('page-scroll-content', undefined, 'span')
    })

    const region = wrapper.find('[data-testid="app-frame__page-scroll"]')

    expect(region.find('[data-testid="page-scroll-content"]').exists()).toBe(true)
  })

  test('the page scroll wrapper is its own layer outside the header region', async () => {
    await mountFrame(800)

    const header = wrapper.find('[data-testid="app-frame__header"]')

    expect(header.find('[data-testid="app-frame__page-scroll"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="app-frame__page-scroll"]').exists()).toBe(true)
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

  test('the page scroll wrapper adds the frame gutter to its edge offset on a wide side dock', async () => {
    await page.viewport(1800, 900)
    await mountFrame(1800)
    const region = wrapper.find('[data-testid="app-frame__page-scroll"]').element

    expect(getComputedStyle(region).right).toBe('125px')
  })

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

  test.each([800, 1400])(
    'on a side dock at width %i the header stacks under the dock and the dock under the page scroll',
    async (width) => {
      await mountFrame(width)

      expect(zOf('header')).toBeLessThan(zOf('dock'))
      expect(zOf('dock')).toBeLessThan(zOf('page-scroll'))
    }
  )

  test('on a bottom dock the page scroll stacks under the dock', async () => {
    await mountFrame(300)

    expect(zOf('page-scroll')).toBeLessThan(zOf('dock'))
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

  test('the content column adds the frame gutter to both sides on a wide side dock', async () => {
    await page.viewport(1800, 900)
    await mountFrame(1800)
    const content = wrapper.find('[data-testid="app-frame__column"]').element

    expect(getComputedStyle(content).paddingLeft).toBe('143px')
    expect(getComputedStyle(content).paddingRight).toBe('250px')
    expect(getComputedStyle(content).marginLeft).toBe('0px')

    await page.viewport(800, 900)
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

  describe('edge-bleed', () => {
    async function mountWithRow(width, { row_style = {}, parent_style = {} } = {}) {
      await page.viewport(Math.max(width, 414), 900)
      createLayoutContext({
        start: (on_measure) => {
          report = on_measure
        },
        stop: () => {}
      })
      wrapper = mount(AppFrame, {
        attachTo: document.body,
        slots: {
          default: () =>
            h('div', { 'data-testid': 'bleed-parent', style: parent_style }, [
              h('div', { 'data-testid': 'bleed-row', class: 'edge-bleed', style: row_style }),
              h('div', { 'data-testid': 'plain-row' })
            ])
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

    function fadeStops(row) {
      return [...row.maskImage.matchAll(/(-?[\d.]+)px/g)].map((m) => parseFloat(m[1]))
    }

    function maskStops(row) {
      return [...row.maskImage.matchAll(/rgba?\(([^)]*)\)\s+([^,]+?)(?=,\s*rgb|\)$)/g)].map((m) => {
        const channels = m[1].split(',').map((c) => parseFloat(c))
        return { alpha: channels[3] ?? 1, position: m[2].trim() }
      })
    }

    const EASED = [0.146, 0.5, 0.854]

    function easedAlpha(floor, eased) {
      return floor + (1 - floor) * eased
    }

    test('side-dock: the start fade runs from the floor at the screen edge to opaque at the column edge across the gutter', async () => {
      const { content, row } = await mountWithRow(800)
      const gutter = parseFloat(content.paddingLeft)
      const stops = maskStops(row)

      expect(stops.slice(0, 5).map((stop) => stop.position)).toEqual(
        [0, 0.25, 0.5, 0.75, 1].map((fraction) => `${gutter * fraction}px`)
      )
      expect(stops[0].alpha).toBeCloseTo(0.05, 2)
      EASED.forEach((eased, index) => {
        expect(stops[index + 1].alpha).toBeCloseTo(easedAlpha(0.05, eased), 2)
      })
      expect(stops[4].alpha).toBe(1)
    })

    test('side-dock: the end fade mirrors the start from the column edge to the floor at 100%', async () => {
      const { content, row } = await mountWithRow(800)
      const gutter = parseFloat(content.paddingRight)
      const stops = maskStops(row)

      expect(stops).toHaveLength(10)
      expect(stops[5].alpha).toBe(1)
      expect(stops.slice(5).map((stop) => stop.position)).toEqual([
        `calc(100% - ${gutter}px)`,
        `calc(100% - ${gutter * 0.75}px)`,
        `calc(100% - ${gutter * 0.5}px)`,
        `calc(100% - ${gutter * 0.25}px)`,
        '100%'
      ])
      ;[...EASED].reverse().forEach((eased, index) => {
        expect(stops[index + 6].alpha).toBeCloseTo(easedAlpha(0.05, eased), 2)
      })
      expect(stops[9].alpha).toBeCloseTo(0.05, 2)
    })

    test('wide side-dock: the fade keeps the 0.05 floor and spans the bleed without the frame gutter', async () => {
      const { row } = await mountWithRow(1800)
      const stops = maskStops(row)

      expect(stops[0].alpha).toBeCloseTo(0.05, 2)
      expect(stops[0].position).toBe('0px')
      expect(stops[4].position).toBe('28px')
      expect(stops[9].alpha).toBeCloseTo(0.05, 2)
    })

    test('--edge-fade-floor overrides the outer alpha', async () => {
      const { row } = await mountWithRow(800, { row_style: { '--edge-fade-floor': '0.4' } })
      const stops = maskStops(row)

      expect(stops[0].alpha).toBeCloseTo(0.4, 2)
      expect(stops[9].alpha).toBeCloseTo(0.4, 2)
      expect(stops[2].alpha).toBeCloseTo(easedAlpha(0.4, 0.5), 2)
    })

    test('side-dock: the row bleeds both sides by the content gutters and pads itself back by them', async () => {
      const { content, row } = await mountWithRow(800)
      const start = parseFloat(content.paddingLeft)
      const end = parseFloat(content.paddingRight)

      expect(start).toBeGreaterThan(0)
      expect(end).toBeGreaterThan(0)
      expect(parseFloat(row.marginLeft)).toBe(-start)
      expect(parseFloat(row.marginRight)).toBe(-end)
      expect(parseFloat(row.paddingLeft)).toBe(start)
      expect(parseFloat(row.paddingRight)).toBe(end)
      expect(parseFloat(row.scrollPaddingLeft)).toBe(start)
      expect(parseFloat(row.scrollPaddingRight)).toBe(end)
    })

    test('bottom-dock: the row bleeds both sides by the content padding', async () => {
      const { content, row } = await mountWithRow(300)
      const gutter = parseFloat(content.paddingLeft)

      expect(gutter).toBeGreaterThan(0)
      expect(parseFloat(row.marginLeft)).toBe(-gutter)
      expect(parseFloat(row.marginRight)).toBe(-parseFloat(content.paddingRight))
      expect(parseFloat(row.paddingLeft)).toBe(gutter)
    })

    test('wide side-dock: the bleed excludes the frame gutter on each side', async () => {
      const { content, row } = await mountWithRow(1800)

      expect(parseFloat(content.paddingLeft)).toBe(143)
      expect(parseFloat(row.marginLeft)).toBe(-28)
      expect(parseFloat(row.marginRight)).toBe(-135)
      expect(parseFloat(row.paddingLeft)).toBe(28)
      expect(parseFloat(row.paddingRight)).toBe(135)
      expect(parseFloat(row.scrollPaddingLeft)).toBe(28)
      expect(parseFloat(row.scrollPaddingRight)).toBe(135)
    })

    test('a narrow gutter fades across exactly its own width', async () => {
      const { row } = await mountWithRow(300, { row_style: { '--edge-bleed-start': '10px' } })

      expect(parseFloat(row.marginLeft)).toBe(-10)
      expect(
        maskStops(row)
          .slice(0, 5)
          .map((stop) => stop.position)
      ).toEqual(['0px', '2.5px', '5px', '7.5px', '10px'])
    })

    test('zero bleed on a side clips hard with no fade on that side', async () => {
      const { row } = await mountWithRow(800, {
        row_style: { '--edge-bleed-start': '0px', '--edge-bleed-end': '0px' }
      })

      expect(row.marginLeft).toBe('0px')
      expect(row.marginRight).toBe('0px')
      expect(row.paddingLeft).toBe('0px')
      expect(row.paddingRight).toBe('0px')
      expect(row.maskImage).not.toBe('none')
      expect(fadeStops(row).length).toBeGreaterThan(0)
      expect(fadeStops(row).every((stop) => stop === 0)).toBe(true)
    })

    test('--edge-bleed-start overrides only the start side', async () => {
      const { content, row } = await mountWithRow(800, {
        parent_style: { '--edge-bleed-start': '0px' }
      })

      expect(row.marginLeft).toBe('0px')
      expect(row.paddingLeft).toBe('0px')
      expect(parseFloat(row.marginRight)).toBe(-parseFloat(content.paddingRight))
    })

    test('--edge-bleed-end overrides only the end side', async () => {
      const { content, row } = await mountWithRow(800, {
        parent_style: { '--edge-bleed-end': '12px' }
      })

      expect(parseFloat(row.marginRight)).toBe(-12)
      expect(parseFloat(row.paddingRight)).toBe(12)
      expect(parseFloat(row.marginLeft)).toBe(-parseFloat(content.paddingLeft))
    })

    test('a row without the utility is untouched', async () => {
      const { plain } = await mountWithRow(800)

      expect(plain.marginLeft).toBe('0px')
      expect(plain.maskImage).toBe('none')
    })
  })

  test('registers the content area as the content focus target on mount', async () => {
    await mountFrame(800)

    focusContentArea()

    expect(document.activeElement).toBe(wrapper.find('[data-testid="app-frame__content"]').element)
  })
})

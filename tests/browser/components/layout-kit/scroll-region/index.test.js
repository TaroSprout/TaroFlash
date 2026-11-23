import '@/styles/main.css' // required so the handle's display reads a real computed value instead of passing vacuously

import { describe, test, expect, afterEach, vi } from 'vite-plus/test'
import { userEvent } from 'vite-plus/test/browser'
import { mount } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ScrollRegion from '@/components/layout-kit/scroll-region/index.vue'
import { waitForScrollSettle } from '../../../../helpers/scroll-settle'

// ── Helpers ───────────────────────────────────────────────────────────────────
// Tailwind's utility classes aren't compiled in this test environment, so the
// scroller's own `flex-1`/`min-h-0` can't be trusted to clip it to the parent's
// height. Force real geometry directly with inline styles instead, the same
// way the scroll-bar tests fake a scrollable container.
//
// `stubs: { transition: false }` is not optional: test-utils replaces
// <Transition> with a <transition-stub> element by default, and that extra
// element sits between the region and its handle — which breaks the direct-child
// selector the handle's absolute positioning is written with, leaving the bar
// with no height and nothing to drag.

let _activeWrappers = []
let _activeHosts = []

afterEach(async () => {
  for (const w of _activeWrappers) w.unmount()
  _activeWrappers = []
  for (const h of _activeHosts) h.remove()
  _activeHosts = []
})

const waitForUpdate = waitForScrollSettle

function root(wrapper) {
  return wrapper.find('[data-testid="scroll-region"]')
}

function handle(wrapper) {
  return wrapper.find('[data-testid="scroll-region__handle"]')
}

function content(wrapper) {
  return wrapper.find('[data-testid="content"]')
}

function scroller(wrapper) {
  return wrapper.find('[data-testid="scroll-region__scroller"]')
}

function forceScrollerGeometry(wrapper, height) {
  const el = scroller(wrapper).element
  el.style.height = `${height}px`
  el.style.overflowY = 'auto'
  el.style.display = 'block'
}

/** Mounts a self-scrolling region with a real, fixed-height container and a resizable content child. */
function mountRegion({
  height = 100,
  contentHeight = 500,
  attachTo = document.body,
  layout_mode = null,
  props = {},
  attrs = {},
  contentStyle = ''
} = {}) {
  if (layout_mode) {
    attachTo = document.createElement('div')
    attachTo.setAttribute('data-layout-mode', layout_mode)
    document.body.appendChild(attachTo)
    _activeHosts.push(attachTo)
  }
  const wrapper = mount(ScrollRegion, {
    attachTo,
    props,
    attrs,
    global: { stubs: { transition: false } },
    slots: {
      default: () =>
        h('div', {
          'data-testid': 'content',
          style: `height: ${contentHeight}px; ${contentStyle}`
        })
    }
  })
  _activeWrappers.push(wrapper)
  if (height !== null) forceScrollerGeometry(wrapper, height)
  return wrapper
}

function pxOf(el, property) {
  return Number.parseFloat(getComputedStyle(el)[property])
}

// ── Handle visibility follows overflow ──────────────────────────

describe('ScrollRegion — handle appears only on overflow and disappears when content shrinks', () => {
  test('no handle when content fits the container', async () => {
    const wrapper = mountRegion({ height: 100, contentHeight: 50 })
    await waitForUpdate()

    expect(handle(wrapper).exists()).toBe(false)
  })

  test('handle appears once content overflows the container', async () => {
    const wrapper = mountRegion({ height: 100, contentHeight: 500 })
    await waitForUpdate()

    expect(handle(wrapper).exists()).toBe(true)
  })

  test('handle disappears again once content shrinks back under the container height', async () => {
    const wrapper = mountRegion({ height: 100, contentHeight: 500 })
    await waitForUpdate()
    expect(handle(wrapper).exists()).toBe(true)

    content(wrapper).element.style.height = '50px'
    await waitForUpdate()

    expect(handle(wrapper).exists()).toBe(false)
  })
})

// ── Handle resizes on content growth alone ──────────────────────

describe('ScrollRegion — handle resizes when content grows with no scroll or resize event', () => {
  test('growing the content past the container reveals the handle without a scroll or resize event', async () => {
    const wrapper = mountRegion({ height: 100, contentHeight: 90 })
    await waitForUpdate()
    expect(handle(wrapper).exists()).toBe(false)

    // Mutating the child's own height directly — no scroll/resize event dispatched.
    content(wrapper).element.style.height = '500px'
    await waitForUpdate()

    expect(handle(wrapper).exists()).toBe(true)
  })
})

// ── The gutter is carved out of the inset the consumer declared ─
// A consumer says how far in from its end edge the content stops
// (`--scroll-content-inset`) and pads with the `--scroll-content-pad-end` the
// region publishes back. Whatever the region takes for the handle's band, the
// two together have to add back up to the inset the consumer asked for, or the
// content column lands somewhere the design never put it.

describe('ScrollRegion — the handle band plus the published end padding equal the declared inset', () => {
  async function mountWithInset(inset) {
    const wrapper = mountRegion({
      layout_mode: 'desktop',
      height: 100,
      contentHeight: 500,
      props: { gutter: 'inside' },
      attrs: { style: `--scroll-content-inset: ${inset}` },
      contentStyle: 'padding-right: var(--scroll-content-pad-end);'
    })
    await waitForUpdate()
    return wrapper
  }

  test('an inset wider than the gutter leaves the leftover as end padding', async () => {
    const wrapper = await mountWithInset('80px')

    const band = pxOf(scroller(wrapper).element, 'paddingInlineEnd')
    const pad_end = pxOf(content(wrapper).element, 'paddingRight')

    expect(band).toBeGreaterThan(0)
    expect(band + pad_end).toBe(80)
  })

  test('an inset narrower than the gutter narrows the band and leaves no end padding', async () => {
    const wrapper = await mountWithInset('8px')

    const band = pxOf(scroller(wrapper).element, 'paddingInlineEnd')
    const pad_end = pxOf(content(wrapper).element, 'paddingRight')

    expect(band).toBe(8)
    expect(pad_end).toBe(0)
  })

  test('a consumer that declares no inset gets the whole gutter as the band', async () => {
    const wrapper = mountRegion({
      layout_mode: 'desktop',
      height: 100,
      contentHeight: 500,
      props: { gutter: 'inside' },
      contentStyle: 'padding-right: var(--scroll-content-pad-end);'
    })
    await waitForUpdate()

    expect(pxOf(scroller(wrapper).element, 'paddingInlineEnd')).toBeGreaterThan(0)
    expect(pxOf(content(wrapper).element, 'paddingRight')).toBe(0)
  })

  test('an outside gutter reserves nothing inside the scrolling box', async () => {
    const wrapper = mountRegion({ height: 100, contentHeight: 500 })
    await waitForUpdate()

    expect(pxOf(scroller(wrapper).element, 'paddingInlineEnd')).toBe(0)
  })
})

describe('ScrollRegion — gutter and handle follow the layout mode', () => {
  test.each(['side-dock', 'desktop'])(
    'in the %s layout the gutter is 2rem and the handle is displayed',
    async (layout_mode) => {
      const wrapper = mountRegion({ layout_mode, height: 100, contentHeight: 500 })
      await waitForUpdate()

      expect(
        getComputedStyle(root(wrapper).element).getPropertyValue('--scroll-gutter').trim()
      ).toBe('2rem')
      expect(getComputedStyle(handle(wrapper).element).display).toBe('block')
    }
  )

  test('in the bottom-dock layout the gutter is 0 and the handle is hidden', async () => {
    const wrapper = mountRegion({ layout_mode: 'bottom-dock', height: 100, contentHeight: 500 })
    await waitForUpdate()

    expect(getComputedStyle(root(wrapper).element).getPropertyValue('--scroll-gutter').trim()).toBe(
      '0px'
    )
    expect(getComputedStyle(handle(wrapper).element).display).toBe('none')
  })

  test('with no layout answer the gutter is 0 and the handle is hidden', async () => {
    const wrapper = mountRegion({ height: 100, contentHeight: 500 })
    await waitForUpdate()

    expect(getComputedStyle(root(wrapper).element).getPropertyValue('--scroll-gutter').trim()).toBe(
      '0px'
    )
    expect(getComputedStyle(handle(wrapper).element).display).toBe('none')
  })
})

// ── A host can take the scroller away ───────────────────────────
// A window that docks to the viewport edge grows to its children and lets the
// sheet around it do the scrolling. It says so with `--scroll-overflow: visible`
// and a height of auto; the handle then goes on its own, because a box that
// grows to its content never overflows.

describe('ScrollRegion — a host that sets --scroll-overflow drops the scroller', () => {
  test('the scrolling box stops scrolling and no handle is drawn', async () => {
    const wrapper = mountRegion({
      height: null,
      contentHeight: 500,
      attrs: { style: '--scroll-overflow: visible;' }
    })
    await waitForUpdate()

    expect(getComputedStyle(scroller(wrapper).element).overflowY).toBe('visible')
    expect(handle(wrapper).exists()).toBe(false)
  })

  test('the same region scrolls and draws a handle without that declaration', async () => {
    const wrapper = mountRegion({ height: 100, contentHeight: 500 })
    await waitForUpdate()

    expect(getComputedStyle(scroller(wrapper).element).overflowY).toBe('auto')
    expect(handle(wrapper).exists()).toBe(true)
  })
})

// ── An external target keeps the host's positioning ─────────────

describe('ScrollRegion — data-scroll reflects who owns the scroller', () => {
  test('no target: the region owns its own scroller and becomes the positioning box', async () => {
    const wrapper = mountRegion({ height: 100, contentHeight: 500 })
    await waitForUpdate()

    expect(root(wrapper).attributes('data-scroll')).toBe('self')
    expect(getComputedStyle(root(wrapper).element).position).toBe('relative')
  })

  test('an external target: the host stays the positioning box', async () => {
    const external = document.createElement('div')
    external.id = 'external-scroller'
    document.body.appendChild(external)
    _activeHosts.push(external)

    const wrapper = mountRegion({
      height: 100,
      contentHeight: 500,
      props: { target: '#external-scroller' }
    })
    await waitForUpdate()

    expect(root(wrapper).attributes('data-scroll')).toBe('external')
    expect(getComputedStyle(root(wrapper).element).position).toBe('static')
  })
})

describe('ScrollRegion — reveal', () => {
  function mountReveal(reveal, extra = {}) {
    return mountRegion({
      layout_mode: 'desktop',
      height: 100,
      contentHeight: 500,
      props: { reveal, ...extra }
    })
  }

  function handleStyle(wrapper) {
    return getComputedStyle(handle(wrapper).element)
  }

  function startDrag(wrapper) {
    const thumb = wrapper.find('[data-testid="ui-kit-scroll-bar__thumb"]').element
    thumb.setPointerCapture = () => {}
    thumb.hasPointerCapture = () => true
    thumb.releasePointerCapture = () => {}
    thumb.dispatchEvent(
      new PointerEvent('pointerdown', { clientY: 0, pointerId: 1, bubbles: true })
    )
  }

  test('reveal defaults to always', async () => {
    const wrapper = mountRegion({ height: 100, contentHeight: 500 })
    await waitForUpdate()

    expect(root(wrapper).attributes('data-reveal')).toBe('always')
  })

  test('always: the handle stays visible and interactive at rest, with no reveal strip', async () => {
    const wrapper = mountReveal('always')
    await waitForUpdate()

    await vi.waitFor(() => expect(handleStyle(wrapper).opacity).toBe('1'))
    expect(handleStyle(wrapper).pointerEvents).not.toBe('none')
    expect(wrapper.find('[data-testid="scroll-region__reveal-strip"]').exists()).toBe(false)
  })

  test('scroll: the root carries data-reveal and starts not scrolling', async () => {
    const wrapper = mountReveal('scroll')
    await waitForUpdate()

    expect(root(wrapper).attributes('data-reveal')).toBe('scroll')
    expect(root(wrapper).attributes('data-scrolling')).toBe('false')
  })

  test('scroll: an overflowing region draws the reveal strip', async () => {
    const wrapper = mountReveal('scroll')
    await waitForUpdate()

    expect(wrapper.find('[data-testid="scroll-region__reveal-strip"]').exists()).toBe(true)
  })

  test('scroll: the strip is drawn displayed in the desktop layout', async () => {
    const wrapper = mountReveal('scroll')
    await waitForUpdate()

    const strip = wrapper.find('[data-testid="scroll-region__reveal-strip"]').element

    expect(getComputedStyle(strip).display).toBe('block')
  })

  test('scroll: the strip reaches past the region edge by the reach the host sets', async () => {
    const wrapper = mountRegion({
      layout_mode: 'desktop',
      props: { reveal: 'scroll', gutter: 'none' },
      attrs: { style: '--scroll-reveal-reach: 10px; --scroll-reveal-width: 28px;' }
    })
    await waitForUpdate()

    const strip = getComputedStyle(
      wrapper.find('[data-testid="scroll-region__reveal-strip"]').element
    )

    expect(strip.right).toBe('-10px')
    expect(strip.width).toBe('28px')
  })

  test('scroll: a region that fits has no reveal strip', async () => {
    const wrapper = mountRegion({
      layout_mode: 'desktop',
      height: 100,
      contentHeight: 50,
      props: { reveal: 'scroll' }
    })
    await waitForUpdate()

    expect(wrapper.find('[data-testid="scroll-region__reveal-strip"]').exists()).toBe(false)
  })

  test('scroll: the handle is transparent and ignores the pointer at rest', async () => {
    const wrapper = mountReveal('scroll')
    await waitForUpdate()

    expect(handleStyle(wrapper).opacity).toBe('0')
    expect(handleStyle(wrapper).pointerEvents).toBe('none')
  })

  test('scroll: scrolling shows the handle, and it hides again once scrolling stops', async () => {
    const wrapper = mountReveal('scroll')
    await waitForUpdate()

    scroller(wrapper).element.dispatchEvent(new Event('scroll'))
    await nextTick()

    expect(root(wrapper).attributes('data-scrolling')).toBe('true')
    await vi.waitFor(() => expect(handleStyle(wrapper).opacity).toBe('1'))
    expect(handleStyle(wrapper).pointerEvents).not.toBe('none')

    await vi.waitFor(() => expect(root(wrapper).attributes('data-scrolling')).toBe('false'), {
      timeout: 2000
    })
    await vi.waitFor(() => expect(handleStyle(wrapper).opacity).toBe('0'))
  })

  test('scroll: hovering the region shows the handle, leaving hides it', async () => {
    const wrapper = mountReveal('scroll')
    await waitForUpdate()

    await userEvent.hover(root(wrapper).element)
    await vi.waitFor(() => expect(handleStyle(wrapper).opacity).toBe('1'))

    await userEvent.unhover(root(wrapper).element)
    await vi.waitFor(() => expect(handleStyle(wrapper).opacity).toBe('0'))
  })

  test('scroll: a thumb drag keeps the handle visible without scrolling or hovering', async () => {
    const wrapper = mountReveal('scroll')
    await waitForUpdate()
    expect(handleStyle(wrapper).opacity).toBe('0')

    startDrag(wrapper)
    await nextTick()

    await vi.waitFor(() => expect(handleStyle(wrapper).opacity).toBe('1'))
  })
})

// ── Hidden host, revealed later ─────────────────────────────────

describe('ScrollRegion — mounted inside a display:none host', () => {
  function mountHidden({ height = 100, contentHeight = 500 } = {}) {
    const host = document.createElement('div')
    host.style.display = 'none'
    host.setAttribute('data-layout-mode', 'desktop')
    document.body.appendChild(host)
    _activeHosts.push(host)

    const wrapper = mountRegion({ height, contentHeight, attachTo: host })
    return { wrapper, host }
  }

  test('reports no overflow while the host is hidden', async () => {
    const { wrapper } = mountHidden()
    await waitForUpdate()

    expect(handle(wrapper).exists()).toBe(false)
  })

  test('sizes correctly and the handle appears once the host is revealed', async () => {
    const { wrapper, host } = mountHidden()
    await waitForUpdate()

    host.style.display = ''
    await waitForUpdate()

    expect(handle(wrapper).exists()).toBe(true)
  })

  test('dragging works once the host is revealed', async () => {
    const { wrapper, host } = mountHidden()
    await waitForUpdate()
    host.style.display = ''
    await waitForUpdate()

    const thumbEl = wrapper.find('[data-testid="ui-kit-scroll-bar__thumb"]').element
    thumbEl.setPointerCapture = () => {}
    thumbEl.hasPointerCapture = () => true
    thumbEl.releasePointerCapture = () => {}

    thumbEl.dispatchEvent(
      new PointerEvent('pointerdown', { clientY: 0, pointerId: 1, bubbles: true })
    )
    thumbEl.dispatchEvent(
      new PointerEvent('pointermove', { clientY: 80, pointerId: 1, bubbles: true })
    )
    await waitForUpdate()

    expect(scroller(wrapper).element.scrollTop).toBeGreaterThan(0)
  })
})

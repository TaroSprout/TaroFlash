import '@/styles/main.css' // required so the overlay-downgrade computed-style assertions below read real computed values instead of passing vacuously

import { describe, test, expect, afterEach } from 'vite-plus/test'
import { mount, shallowMount } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import AppWindow from '@/components/layout-kit/app-window/index.vue'
import ScrollRegion from '@/components/layout-kit/scroll-region/index.vue'
import { makeOverlayContext, OVERLAY_CONTEXT_KEY } from '@tests/fixtures/overlay'
import { computedStyleOf } from '@tests/helpers/computed-style'
import { slotStub } from '@tests/helpers/slot-stub'

let _heightCapWrappers = []

afterEach(async () => {
  for (const w of _heightCapWrappers) w.unmount()
  _heightCapWrappers = []
})

function mountWindowWithHeightCap(downgrade) {
  const wrapper = mountWindowAt(downgrade, {}, { style: 'height: 300px' })
  _heightCapWrappers.push(wrapper)
  return wrapper
}

// Default stub: emits press on click so @press="emit('close')" fires through the
// auto-stub layer without needing real button internals.
const UiButtonStub = defineComponent({
  name: 'UiButton',
  inheritAttrs: false,
  props: { iconLeft: String, iconOnly: Boolean, inverted: Boolean, playOnTap: Boolean },
  emits: ['press'],
  setup(_p, { slots, attrs, emit }) {
    return () =>
      h(
        'button',
        {
          ...attrs,
          onClick: (e) => {
            attrs.onClick?.(e)
            emit('press')
          }
        },
        [slots.default?.()]
      )
  }
})

// Render-function stub (no runtime compiler in tests) that exposes the close
// button's default slot so its label text can be asserted.
const UiButtonSlotStub = defineComponent({
  name: 'UiButton',
  setup(_props, { slots }) {
    return () => h('button', slots.default?.())
  }
})

function mountWindow(props = {}, slots = {}, attrs = {}, { attach = false } = {}) {
  return shallowMount(AppWindow, {
    props,
    slots,
    attrs,
    ...(attach ? { attachTo: document.body } : {}),
    global: {
      stubs: { UiButton: UiButtonStub },
      provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext() }
    }
  })
}

const PARENT_STYLE = 'display: flex; flex-direction: column; min-height: 800px'

function downgradeAttrs(downgrade) {
  if (!downgrade) return {}

  return {
    'data-placement': 'sheet',
    ...(downgrade === 'flush' && { 'data-sheet-flush': '' })
  }
}

function mountWindowAt(downgrade, props = {}, attrs = {}, { dock_lane, parent_style = '' } = {}) {
  const Parent = defineComponent({
    setup() {
      return () =>
        h(
          'div',
          {
            ...downgradeAttrs(downgrade),
            ...(dock_lane && { 'data-dock-lane': dock_lane }),
            style: `${PARENT_STYLE}; ${parent_style}`
          },
          h(AppWindow, { ...props, ...attrs })
        )
    }
  })
  return mount(Parent, {
    attachTo: document.body,
    global: {
      stubs: { UiButton: UiButtonStub },
      provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext() }
    }
  })
}

// Wraps AppWindow in a parent that itself carries a data-station, so tests
// can assert the window's own station stays constant regardless of the
// surface it opened over. `mount`, not `shallowMount` — AppWindow is the
// parent's direct child, and shallowMount auto-stubs direct children, which
// would stub the component under test.
function mountWindowInsideStation(ambient_station, props = {}) {
  const Parent = defineComponent({
    setup() {
      return () => h('div', { 'data-station': ambient_station }, h(AppWindow, props))
    }
  })
  return mount(Parent, {
    global: {
      stubs: { UiButton: UiButtonStub },
      provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext() }
    }
  })
}

describe('AppWindow', () => {
  // ── Structure ──────────────────────────────────────────────────────────────

  test('renders the window root + inner element', () => {
    const wrapper = mountWindow()
    expect(wrapper.find('[data-testid="app-window-root"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="app-window"]').exists()).toBe(true)
  })

  test('always renders body slot area', () => {
    const wrapper = mountWindow()
    expect(wrapper.find('[data-testid="app-window__body"]').exists()).toBe(true)
  })

  test('renders the rail slot in the second column, spanning every row', () => {
    const wrapper = mountWindow(
      {},
      { rail: '<div data-testid="rail-content">rail</div>' },
      {},
      { attach: true }
    )

    const rail = wrapper.find('[data-testid="app-window__rail"]')
    expect(rail.find('[data-testid="rail-content"]').exists()).toBe(true)
    const style = getComputedStyle(rail.element)
    expect(style.gridColumnStart).toBe('2')
    expect(style.gridRowStart).toBe('1')
    expect(style.gridRowEnd).toBe('-1')
    wrapper.unmount()
  })

  test('renders neither the rail nor its surface without a rail slot', () => {
    const wrapper = mountWindow()

    expect(wrapper.find('[data-testid="app-window__rail"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="app-window__rail-surface"]').exists()).toBe(false)
  })

  test('paints the rail surface in the second column below the header', () => {
    const wrapper = mountWindow({ title: 'T' }, { rail: '<div>rail</div>' }, {}, { attach: true })

    const style = getComputedStyle(wrapper.find('[data-testid="app-window__rail-surface"]').element)
    expect(style.gridColumnStart).toBe('2')
    expect(style.gridRowStart).toBe('2')
    wrapper.unmount()
  })

  test('body and footer stay in the first column by default', () => {
    const wrapper = mountWindow(
      {},
      { rail: '<div>rail</div>', footer: '<div>foot</div>' },
      {},
      { attach: true }
    )

    for (const id of ['app-window__body', 'app-window__footer']) {
      const style = getComputedStyle(wrapper.find(`[data-testid="${id}"]`).element)
      expect(style.gridColumnStart).toBe('1')
      expect(style.gridColumnEnd).toBe('auto')
    }
    wrapper.unmount()
  })

  test('span_rail stretches body and footer across both columns, and back when it clears', async () => {
    const wrapper = mountWindow(
      { span_rail: true },
      { rail: '<div>rail</div>', footer: '<div>foot</div>' },
      {},
      { attach: true }
    )

    for (const id of ['app-window__body', 'app-window__footer']) {
      expect(getComputedStyle(wrapper.find(`[data-testid="${id}"]`).element).gridColumnEnd).toBe(
        '-1'
      )
    }

    await wrapper.setProps({ span_rail: false })

    for (const id of ['app-window__body', 'app-window__footer']) {
      expect(getComputedStyle(wrapper.find(`[data-testid="${id}"]`).element).gridColumnEnd).toBe(
        'auto'
      )
    }
    wrapper.unmount()
  })

  // ── data-theme passes through via inheritAttrs ─────────────────────────────

  test('forwards data-theme attribute to the window root via inheritAttrs', () => {
    const wrapper = mountWindow({}, {}, { 'data-theme': 'blue-500' })
    expect(wrapper.find('[data-testid="app-window-root"]').attributes('data-theme')).toBe(
      'blue-500'
    )
  })

  test('a caller data-testid replaces the window root testid', () => {
    const wrapper = mountWindow({}, {}, { 'data-testid': 'feedback-board' })
    expect(wrapper.find('[data-testid="feedback-board"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="app-window-root"]').exists()).toBe(false)
  })

  test('routes a caller class to app-window-root', () => {
    const wrapper = mountWindow({}, {}, { class: 'w-248! h-187' }, { attach: true })

    const root_style = getComputedStyle(wrapper.find('[data-testid="app-window-root"]').element)
    expect(root_style.width).toBe('992px')
    expect(root_style.height).toBe('748px')

    wrapper.unmount()
  })

  test('routes a caller inline style to app-window-root', () => {
    const wrapper = mountWindow({}, {}, { style: { maxWidth: '40rem' } })

    expect(wrapper.find('[data-testid="app-window-root"]').attributes('style')).toContain(
      'max-width: 40rem'
    )
  })

  // ── showHeader logic ───────────────────────────────────────────────────────

  test('shows default header when title prop is provided', () => {
    const wrapper = mountWindow({ title: 'My Title' })
    expect(wrapper.find('[data-testid="app-window__header"]').exists()).toBe(true)
  })

  test('hides header when no title and no header slots are provided', () => {
    const wrapper = mountWindow()
    expect(wrapper.find('[data-testid="app-window__header"]').exists()).toBe(false)
  })

  test('shows header when header-content slot is provided', () => {
    const wrapper = mountWindow({}, { 'header-content': '<span>content</span>' })
    expect(wrapper.find('[data-testid="app-window__header"]').exists()).toBe(true)
  })

  test('custom header slot replaces the default header entirely', () => {
    const wrapper = mountWindow(
      { title: 'My Title' },
      { header: '<div data-testid="custom-header">Custom</div>' }
    )
    expect(wrapper.find('[data-testid="custom-header"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="app-window__header"]').exists()).toBe(false)
  })

  // ── title rendering ────────────────────────────────────────────────────────

  test('renders the title prop inside the header', () => {
    const wrapper = mountWindow({ title: 'Hello World' })
    expect(wrapper.find('[data-testid="app-window__header"]').text()).toContain('Hello World')
  })

  // ── close button + show_close_button ───────────────────────────────────────

  test('close button emits close when clicked', async () => {
    const wrapper = mountWindow({ title: 'My Window' })
    const closeBtn = wrapper.findComponent({ name: 'UiButton' })
    expect(closeBtn.exists()).toBe(true)
    await closeBtn.trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  test('hides the built-in close button when show_close_button is false', () => {
    const wrapper = mountWindow({ title: 'My Window', show_close_button: false })
    expect(wrapper.findComponent({ name: 'UiButton' }).exists()).toBe(false)
  })

  test('close button opts into play-on-tap', () => {
    const wrapper = mountWindow({ title: 'My Window' })
    const closeBtn = wrapper.findComponent({ name: 'UiButton' })
    expect(closeBtn.props('playOnTap')).toBe(true)
  })

  test('close button icon defaults to "close"', () => {
    const wrapper = mountWindow({ title: 'My Window' })
    expect(wrapper.findComponent({ name: 'UiButton' }).props('iconLeft')).toBe('close')
  })

  test('close_icon prop overrides the built-in close button icon', () => {
    const wrapper = mountWindow({ title: 'My Window', close_icon: 'arrow-back' })
    expect(wrapper.findComponent({ name: 'UiButton' }).props('iconLeft')).toBe('arrow-back')
  })

  test('renders the built-in close button even when there is no header', () => {
    const wrapper = mountWindow()
    expect(wrapper.findComponent({ name: 'UiButton' }).exists()).toBe(true)
  })

  test('suppresses the built-in close button when a custom header slot is provided', () => {
    const wrapper = mountWindow({}, { header: '<div data-testid="custom-header">x</div>' })
    expect(wrapper.findComponent({ name: 'UiButton' }).exists()).toBe(false)
  })

  test('close button is inverted over a header but plain without one', () => {
    expect(mountWindow({ title: 'x' }).findComponent({ name: 'UiButton' }).props('inverted')).toBe(
      true
    )
    expect(mountWindow().findComponent({ name: 'UiButton' }).props('inverted')).toBe(false)
  })

  test('close button label defaults to "Close" and accepts a close_label override', () => {
    const def = shallowMount(AppWindow, {
      props: { title: 'x' },
      global: {
        stubs: { UiButton: UiButtonSlotStub },
        provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext() }
      }
    })
    expect(def.findComponent({ name: 'UiButton' }).text()).toContain('Close')

    const override = shallowMount(AppWindow, {
      props: { title: 'x', close_label: 'Cancel' },
      global: {
        stubs: { UiButton: UiButtonSlotStub },
        provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext() }
      }
    })
    expect(override.findComponent({ name: 'UiButton' }).text()).toContain('Cancel')
  })

  // ── default slot ───────────────────────────────────────────────────────────

  test('renders default slot content into body', () => {
    const wrapper = mountWindow({}, { default: '<p data-testid="body-content">Body</p>' })
    expect(wrapper.find('[data-testid="body-content"]').exists()).toBe(true)
  })

  // ── sidebar slot ───────────────────────────────────────────────────────────

  test('renders sidebar slot content', () => {
    const wrapper = mountWindow({}, { sidebar: '<div data-testid="sidebar-content">side</div>' })
    expect(wrapper.find('[data-testid="sidebar-content"]').exists()).toBe(true)
  })

  test('header top-left corner follows the sidebar slot as it comes and goes', async () => {
    const show_sidebar = ref(true)
    const Host = defineComponent({
      setup() {
        return () =>
          h(
            AppWindow,
            { title: 'Window' },
            show_sidebar.value ? { sidebar: slotStub('sidebar-content') } : {}
          )
      }
    })
    const wrapper = mount(Host, {
      attachTo: document.body,
      global: {
        stubs: { UiButton: UiButtonStub },
        provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext() }
      }
    })
    const headerRadius = () =>
      getComputedStyle(wrapper.find('[data-testid="app-window__header"]').element)
        .borderTopLeftRadius

    expect(headerRadius()).toBe('0px')

    show_sidebar.value = false
    await nextTick()

    expect(headerRadius()).toBe('32px')

    show_sidebar.value = true
    await nextTick()

    expect(headerRadius()).toBe('0px')

    wrapper.unmount()
  })

  test('container never clips overflow, and its bottom corners drop once the sheet point is crossed', () => {
    const attached = mountWindow({}, {}, {}, { attach: true })
    expect(
      getComputedStyle(attached.find('[data-testid="app-window-container"]').element).overflow
    ).toBe('visible')
    attached.unmount()

    const not_downgraded = mountWindow({}, {}, {}, { attach: true })
    expect(
      getComputedStyle(not_downgraded.find('[data-testid="app-window-container"]').element)
        .borderBottomLeftRadius
    ).toBe('32px')
    not_downgraded.unmount()

    const downgraded = mountWindowAt('sheet')
    expect(
      getComputedStyle(downgraded.find('[data-testid="app-window-container"]').element)
        .borderBottomLeftRadius
    ).toBe('0px')
    downgraded.unmount()
  })

  // The side shadow persists whenever only height docks — only a width dock
  // flushes it to a sheet edge, so the flush swap is gated to the width-only
  // variant, never the width-or-height one.

  test('keeps the persistent side shadow and flushes it only on the width-axis variant', async () => {
    const height_only = mountWindowAt('sheet')
    const persistent_shadow = getComputedStyle(
      height_only.find('[data-testid="app-window-container"]').element
    ).boxShadow
    expect(persistent_shadow).toContain('6px 6px')
    height_only.unmount()

    const width_axis = mountWindowAt('flush')
    const flushed_shadow = getComputedStyle(
      width_axis.find('[data-testid="app-window-container"]').element
    ).boxShadow
    expect(flushed_shadow).not.toContain('6px 6px')
    expect(flushed_shadow).toContain('1px 0px 0px 0px')
    width_axis.unmount()
  })

  test('root wrapper carries relative position and flips to bottom-aligned once the sheet point is crossed', () => {
    const wrapper = mountWindow()
    const classes = wrapper.find('[data-testid="app-window-root"]').classes()
    expect(classes).toContain('relative')

    const not_downgraded = mountWindow({}, {}, {}, { attach: true })
    expect(
      getComputedStyle(not_downgraded.find('[data-testid="app-window-root"]').element).marginTop
    ).toBe('0px')
    not_downgraded.unmount()

    const downgraded = mountWindowAt('sheet')
    const downgraded_margin_top = getComputedStyle(
      downgraded.find('[data-testid="app-window-root"]').element
    ).marginTop
    expect(Number.parseFloat(downgraded_margin_top)).toBeGreaterThan(0)
    downgraded.unmount()
  })

  // Collapses to content height on either dock axis — the browser-verified
  // double-scroll fix.

  describe('root wrapper drops the height cap once downgraded, on either dock axis', () => {
    test('keeps the caller-set height cap while not downgraded', async () => {
      const wrapper = mountWindowWithHeightCap()
      expect(getComputedStyle(wrapper.find('[data-testid="app-window-root"]').element).height).toBe(
        '300px'
      )
    })

    test('drops the height cap once the width axis alone downgrades', async () => {
      const wrapper = mountWindowWithHeightCap('flush')
      expect(
        getComputedStyle(wrapper.find('[data-testid="app-window-root"]').element).height
      ).not.toBe('300px')
    })

    test('drops the height cap once the height axis alone downgrades', async () => {
      const wrapper = mountWindowWithHeightCap('sheet')
      expect(
        getComputedStyle(wrapper.find('[data-testid="app-window-root"]').element).height
      ).not.toBe('300px')
    })
  })

  // A window stamps a constant station, never varying with the surface it is mounted inside.

  test('stamps the constant data-station="window" with no ambient surface', () => {
    const wrapper = mountWindow()
    expect(wrapper.find('[data-testid="app-window-container"]').attributes('data-station')).toBe(
      'window'
    )
  })

  test('data-station="window" does not vary with a surrounding station', () => {
    const wrapper = mountWindowInsideStation('panel')
    expect(wrapper.find('[data-testid="app-window-container"]').attributes('data-station')).toBe(
      'window'
    )
  })

  // ── header_border prop ────────────────────────────────────────────────────

  test('defaults the header border to "wave"', () => {
    const wrapper = mountWindow({ title: 'x' })
    expect(
      wrapper.find('[data-testid="app-window__header"]').attributes('data-header-border')
    ).toBe('wave')
  })

  test('reflects header_border="cloud" on the header data-header-border attribute', () => {
    const wrapper = mountWindow({ title: 'x', header_border: 'cloud' })
    expect(
      wrapper.find('[data-testid="app-window__header"]').attributes('data-header-border')
    ).toBe('cloud')
  })

  test('reflects header_border="none" on the header data-header-border attribute', () => {
    const wrapper = mountWindow({ title: 'x', header_border: 'none' })
    expect(
      wrapper.find('[data-testid="app-window__header"]').attributes('data-header-border')
    ).toBe('none')
  })

  // ── window_px prop ─────────────────────────────────────────────────────────

  test('applies window_px as an inline --window-px style override', () => {
    const wrapper = mountWindow({ window_px: '3rem' })
    expect(wrapper.find('[data-testid="app-window-root"]').attributes('style')).toContain(
      '--window-px: 3rem'
    )
  })

  test('window padding widens at the flush sheet point and not before', async () => {
    const windowPx = (wrapper) =>
      getComputedStyle(wrapper.find('[data-testid="app-window-root"]').element)
        .getPropertyValue('--window-px')
        .trim()

    const above = mountWindowAt()
    expect(windowPx(above)).toBe('2rem')
    above.unmount()

    const below = mountWindowAt('flush')
    expect(windowPx(below)).toBe('4.5rem')
    below.unmount()
  })

  describe('close slot under an app dock lane', () => {
    const LANE_STYLE = '--dock-box-end: 20px; --dock-lane-width: 107px; --frame-gutter: 0px'

    const mountUnderLane = (dock_lane, downgrade = 'flush') =>
      mountWindowAt(downgrade, {}, {}, { dock_lane, parent_style: LANE_STYLE })

    test('once flush, the close slot is centred in the dock lane using the published box end and lane width', async () => {
      const wrapper = mountUnderLane('app')

      const style = computedStyleOf(wrapper, 'app-window__close-slot')

      expect(style.right).toBe('20px')
      expect(style.width).toBe('107px')
      expect(style.justifyContent).toBe('center')
      wrapper.unmount()
    })

    test('the close slot adds the frame gutter to the box end', async () => {
      const wrapper = mountWindowAt(
        'flush',
        {},
        {},
        {
          dock_lane: 'app',
          parent_style: '--dock-box-end: 20px; --dock-lane-width: 107px; --frame-gutter: 30px'
        }
      )

      expect(computedStyleOf(wrapper, 'app-window__close-slot').right).toBe('50px')
      wrapper.unmount()
    })

    test('without an app dock lane the close slot keeps its left corner', async () => {
      const wrapper = mountUnderLane('os')

      const style = computedStyleOf(wrapper, 'app-window__close-slot')

      expect(style.left).toBe('0px')
      expect(style.width).not.toBe('107px')
      wrapper.unmount()
    })

    test('above the flush point the close slot ignores the dock lane', async () => {
      const wrapper = mountUnderLane('app', null)

      expect(computedStyleOf(wrapper, 'app-window__close-slot').left).toBe('0px')
      expect(computedStyleOf(wrapper, 'app-window__close-slot').width).not.toBe('107px')
      wrapper.unmount()
    })
  })

  // ── scroll_body prop ─────────────────────────────────────────
  // The body becomes the scrolling region only when opted in, and the header
  // fill (an opaque strip meant to occlude a lowered overlay) must not render
  // alongside a scrolling body — rendering both was the regression that
  // occluded scrolled content on a straight line.

  test('scroll_body off: body carries no data-scroll-body and the header fill renders', () => {
    const wrapper = mountWindow({ title: 'x' })
    expect(wrapper.find('[data-testid="app-window__body"]').attributes('data-scroll-body')).toBe(
      undefined
    )
    expect(wrapper.find('[data-testid="app-window__header-fill"]').exists()).toBe(true)
  })

  test('scroll_body on: body carries data-scroll-body and the header fill does not render', () => {
    const wrapper = mountWindow({ title: 'x', scroll_body: true })
    expect(wrapper.find('[data-testid="app-window__body"]').attributes('data-scroll-body')).toBe(
      'true'
    )
    expect(wrapper.find('[data-testid="app-window__header-fill"]').exists()).toBe(false)
  })

  test('scroll_body on: renders a scroll region targeting the body', () => {
    const wrapper = mountWindow({ title: 'x', scroll_body: true })
    expect(wrapper.findComponent(ScrollRegion).exists()).toBe(true)
  })

  test('scroll_body off: renders no scroll region', () => {
    const wrapper = mountWindow({ title: 'x' })
    expect(wrapper.findComponent(ScrollRegion).exists()).toBe(false)
  })

  // The region owns the scroller inside the body, so the padding that keeps
  // content clear of the header rides on the scrolling box — putting it on the
  // body instead would scroll the gap away with the content.

  test('scroll_body on: the region reserves its gutter inside the body', () => {
    const wrapper = mountWindow({ title: 'x', scroll_body: true })
    expect(wrapper.findComponent(ScrollRegion).props('gutter')).toBe('inside')
  })

  test('scroll_body on: the header depth pads the scrolling box, not the body', () => {
    const wrapper = mountWindow({ title: 'x', scroll_body: true })
    expect(wrapper.findComponent(ScrollRegion).props('scroller_class')).toContain(
      'pt-(--window-header-depth)'
    )
    expect(wrapper.find('[data-testid="app-window__body"]').classes()).not.toContain(
      'pt-(--window-header-depth)'
    )
  })

  test('scroll_body on: publishes the header depth the handle and the padding both read', () => {
    const wrapper = mountWindow({ title: 'x', scroll_body: true })
    expect(wrapper.find('[data-testid="app-window-root"]').attributes('style')).toContain(
      '--window-header-depth: 50px'
    )
  })

  test('a headerless scrolling window publishes no header depth', () => {
    const wrapper = mountWindow({ scroll_body: true })
    expect(wrapper.find('[data-testid="app-window-root"]').attributes('style') ?? '').not.toContain(
      '--window-header-depth'
    )
  })

  test('a header border with no fill strip publishes a zero depth', () => {
    const wrapper = mountWindow({ title: 'x', scroll_body: true, header_border: 'none' })
    expect(wrapper.find('[data-testid="app-window-root"]').attributes('style')).toContain(
      '--window-header-depth: 0px'
    )
  })

  // ── bottom-edge track inset ──────────────────────────────────
  // The window clips on its bottom corner curve, so a handle drawn all the way
  // down loses its cap there. The body is marked as sitting on that edge only
  // when nothing else does — a footer is what takes the edge otherwise.

  test('marks the body as the window bottom edge when no footer is passed', () => {
    const wrapper = mountWindow()
    expect(wrapper.find('[data-testid="app-window__body"]').attributes('data-window-edge')).toBe(
      'bottom'
    )
  })

  test('leaves the bottom-edge mark off the body when a footer is passed', () => {
    const wrapper = mountWindow({}, { footer: '<div data-testid="footer-content">Footer</div>' })
    expect(wrapper.find('[data-testid="app-window__body"]').attributes('data-window-edge')).toBe(
      undefined
    )
  })

  // ── footer slot ──────────────────────────────────────────────
  // A pinned action bar must not scroll away with the body, and an empty
  // footer must not occupy space.

  test('renders footer slot content outside the scrolling body when filled', () => {
    const wrapper = mountWindow({}, { footer: '<div data-testid="footer-content">Footer</div>' })
    const footer = wrapper.find('[data-testid="app-window__footer"]')
    expect(footer.exists()).toBe(true)
    expect(footer.find('[data-testid="footer-content"]').exists()).toBe(true)
    expect(
      wrapper
        .find('[data-testid="app-window__body"]')
        .find('[data-testid="footer-content"]')
        .exists()
    ).toBe(false)
  })

  test('does not render the footer element when no footer slot content is provided', () => {
    const wrapper = mountWindow()
    expect(wrapper.find('[data-testid="app-window__footer"]').exists()).toBe(false)
  })

  // ── header slot stacking ─────────────────────────────────────
  // The header slot wrapper must never carry its own z-index — that would
  // make it a stacking context and break a floating overlay elsewhere that
  // relies on ordering between the header (z-10) and the fill (z-20).

  test('header slot wrapper carries no z-index utility class', () => {
    const wrapper = mountWindow({ title: 'x' })
    const classes = wrapper.find('[data-testid="app-window__header-slot"]').classes()
    expect(classes.some((c) => /(^|:)z-/.test(c))).toBe(false)
  })
})

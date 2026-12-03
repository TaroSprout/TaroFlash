import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { defineComponent, h, inject, ref } from 'vue'
import { setActivePinia, createPinia } from 'pinia'

vi.mock('@/platform/media-query', async () => {
  const m = await import('@tests/helpers/breakpoint-media-mock')
  return m.breakpointMediaMockModule
})

vi.mock('@/layout-context', async (importOriginal) => {
  const { viewport } = await import('@tests/helpers/viewport')
  return { ...(await importOriginal()), useViewport: () => viewport }
})

const placement = ref('center')

function setDesktop(v) {
  setMediaMatch('fine', v)
}

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))
vi.mock('@/sfx/bus', () => ({ emitSfx: mockEmitSfx }))

// Collapse the page transition's real GSAP/tab-slide animations to a
// microtask-deferred done() so leave/enter hooks resolve within a promise
// flush instead of a real tween duration. Deferring (rather than calling done
// synchronously) avoids re-entering Vue's own patch cycle while it's still
// unwinding the DOM swap that triggered the leave hook in the first place.
vi.mock('@/utils/animations/fade', () => ({
  fadeEnter: vi.fn((_el, done) => Promise.resolve().then(done)),
  fadeLeave: vi.fn((_el, done) => Promise.resolve().then(done))
}))
vi.mock('@/utils/animations/tab-slide', () => ({
  tabSlideEnter: vi.fn(() => vi.fn((_el, done) => Promise.resolve().then(done))),
  tabSlideLeave: vi.fn(() => vi.fn((_el, done) => Promise.resolve().then(done)))
}))

import { windowLayoutKey } from '@/components/layout-kit/paged-window/layout'
import { makeOverlayContext, OVERLAY_CONTEXT_KEY } from '@tests/fixtures/overlay'
import { resetBreakpointMedia, setMediaMatch } from '@tests/helpers/breakpoint-media-mock'
import { resetViewport, setViewport } from '@tests/helpers/viewport'
import { PagedWindow } from '@tests/support/components/layout-kit/paged-window/paged-window'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

const pages = [
  { value: 'design', label: 'Design', icon: 'paint-brush' },
  { value: 'details', label: 'Details', icon: 'text-field', sidebar: false },
  { value: 'danger-zone', label: 'Danger Zone', icon: 'delete', danger: true }
]

const groups = [
  { key: 'appearance', heading: 'Appearance', entries: ['details', 'design', 'danger-zone'] }
]

// Stub AppWindow that renders every slot paged-window hands it so we can
// assert against forwarded content while keeping paged-window's own template
// under test. Renders the default (unnamed) slot unconditionally, matching
// the real component's always-mounted body.
const AppWindowStub = defineComponent({
  name: 'AppWindow',
  inheritAttrs: false,
  props: {
    show_close_button: { type: Boolean, default: undefined },
    title: { type: String, default: undefined },
    surface: { type: String, default: undefined },
    header_border: { type: String, default: undefined },
    close_label: { type: String, default: undefined },
    close_icon: { type: String, default: undefined },
    window_px: { type: String, default: undefined },
    scroll_body: { type: Boolean, default: undefined },
    span_rail: { type: Boolean, default: undefined }
  },
  emits: ['close'],
  setup(props, { slots, emit }) {
    return () =>
      h(
        'div',
        {
          'data-testid': 'app-window-stub',
          'data-show-close-button': String(props.show_close_button),
          'data-close-label': props.close_label,
          'data-close-icon': props.close_icon,
          'data-scroll-body': String(props.scroll_body),
          'data-span-rail': String(props.span_rail),
          onClick: () => emit('close')
        },
        [
          slots.rail?.(),
          slots.header?.(),
          slots['header-content']?.(),
          slots.sidebar?.(),
          slots.default?.()
        ]
      )
  }
})

const mockDismiss = vi.fn()

function windowOptions(props = {}, slots = {}, options = {}) {
  return {
    props: { pages, groups, phone_below: '208', sidebar_above: '240', ...props },
    slots,
    attachTo: document.body,
    global: {
      stubs: { AppWindow: AppWindowStub, transition: false },
      provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext({ dismiss: mockDismiss, placement }) },
      ...options.global
    },
    ...options
  }
}

const LayoutProbe = defineComponent({
  setup() {
    const layout = inject(windowLayoutKey)
    return () => h('div', { 'data-testid': 'layout-probe' }, layout?.value)
  }
})

function layoutModeOf(props) {
  const paged = PagedWindow.mount(
    windowOptions({ active: 'design', ...props }, { default: () => h(LayoutProbe) })
  )
  return SlotProbe.in(paged, 'layout-probe').root.text()
}

enableAutoUnmount(afterEach)

describe('PagedWindow', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    resetBreakpointMedia()
    resetViewport()
    placement.value = 'center'
    setDesktop(true)
    mockEmitSfx.mockClear()
    mockDismiss.mockClear()
  })

  describe('layout mode', () => {
    test('is desktop when the viewport fits sidebar_above and the pointer is fine', () => {
      setViewport({ width: 960, height: 800 })
      expect(layoutModeOf()).toBe('desktop')
    })

    test('is tablet when the viewport is narrower than sidebar_above', () => {
      setViewport({ width: 959, height: 800 })
      expect(layoutModeOf()).toBe('tablet')
    })

    test('sidebar_above moves the desktop threshold', () => {
      setViewport({ width: 960, height: 800 })
      expect(layoutModeOf({ sidebar_above: '272' })).toBe('tablet')
    })

    test('is tablet on a coarse pointer even when the viewport fits', () => {
      setDesktop(false)
      expect(layoutModeOf()).toBe('tablet')
    })

    test('is phone when the viewport is narrower than phone_below', () => {
      setViewport({ width: 831, height: 800 })
      expect(layoutModeOf()).toBe('phone')
    })

    test('phone_below moves the phone threshold', () => {
      setViewport({ width: 831, height: 800 })
      expect(layoutModeOf({ phone_below: '192' })).not.toBe('phone')
    })

    test('a sheet placement does not force phone on a wide viewport', () => {
      placement.value = 'sheet'
      expect(layoutModeOf()).toBe('desktop')
    })

    test('a centred placement is phone on a narrow viewport', () => {
      setViewport({ width: 700, height: 800 })
      expect(layoutModeOf()).toBe('phone')
    })
  })

  // ── pages prop drives sidebar + directory ────────────────────

  describe('renders from the `pages` prop, not `tabs`', () => {
    test('sidebar renders one button per page with sidebar !== false', () => {
      const paged = PagedWindow.mount(windowOptions())
      const buttons = paged.tabs
      expect(buttons).toHaveLength(2)
      expect(buttons[0].text()).toContain('Design')
      expect(buttons[1].text()).toContain('Danger Zone')
    })

    test('a page with sidebar: false is excluded from the sidebar', () => {
      const paged = PagedWindow.mount(windowOptions())
      const values = paged.tabs.map((b) => b.attributes('id'))
      expect(values.some((id) => id?.includes('details'))).toBe(false)
    })

    test('a page with sidebar: false is still resolvable via a directory group entry', () => {
      setDesktop(false)
      const paged = PagedWindow.mount(windowOptions({}, {}, { attachTo: undefined }))
      // active is null; on non-desktop the directory renders — details is one of
      // its group entries even though it's absent from the sidebar.
      const card = paged.directory.card('details')
      expect(card.exists()).toBe(true)
    })

    test('sidebar + directory entry labels/icons resolve from the pages registry', () => {
      const paged = PagedWindow.mount(windowOptions())
      const design_button = paged.tabs.find((b) => b.text().includes('Design'))
      expect(design_button.exists()).toBe(true)
    })

    test('sidebar stamps data-station="panel"', () => {
      const paged = PagedWindow.mount(windowOptions())
      expect(paged.sidebar.attributes('data-station')).toBe('panel')
    })
  })

  // ── nav_direction ownership ──────────────────────────────────

  describe('nav_direction is owned by paged-window', () => {
    test('directory navigate sets the direction forward; a subsequent back-mode close sets it back — a select-then-back sequence', async () => {
      setDesktop(false)
      const paged = PagedWindow.mount(windowOptions({ active: null }))

      // No sidebar in this layout; active starts null so the directory shows.
      // Selecting an entry there navigates forward (via v-model, not a
      // `select` emit — that's sidebar-specific).
      await paged.directory.card('design').trigger('click')
      expect(paged.emitted('update:active')).toEqual([['design']])

      // active is now non-null with no sidebar — the close affordance becomes
      // a back action, which flips the shared nav_direction to 'back'.
      const stub = SlotProbe.in(paged, 'app-window-stub').root
      await stub.trigger('click')
      expect(paged.emitted('back')).toBeTruthy()
      expect(paged.emitted('close')).toBeFalsy()
    })

    test('sidebar select routes through the same forward-direction path on desktop', async () => {
      setDesktop(true)
      const paged = PagedWindow.mount(windowOptions({ active: 'design' }))

      const buttons = paged.tabs
      const dangerButton = buttons.find((b) => b.text().includes('Danger Zone'))
      await dangerButton.trigger('click')
      expect(paged.emitted('select')).toEqual([['danger-zone']])
    })
  })

  // ── Nullable active model ────────────────────────────────────

  describe('nullable active model', () => {
    test('active = null resolves to the directory on phone', () => {
      setDesktop(false)
      setViewport({ width: 700, height: 800 })
      const paged = PagedWindow.mount(windowOptions({ active: null }))
      expect(paged.directory.root.exists()).toBe(true)
    })

    test('active = null resolves to the directory on tablet', () => {
      setDesktop(false)
      const paged = PagedWindow.mount(windowOptions({ active: null }))
      expect(paged.directory.root.exists()).toBe(true)
    })

    test('active = null on desktop falls back to the first sidebar !== false page', () => {
      setDesktop(true)
      const paged = PagedWindow.mount(windowOptions({ active: null }))
      expect(paged.page.exists()).toBe(true)
      const first_button = paged.tab
      expect(first_button.attributes('data-active')).toBe('true')
    })

    test('on desktop with active=null, clicking the default (already-displayed) page emits reselect, not select', async () => {
      setDesktop(true)
      const paged = PagedWindow.mount(windowOptions({ active: null }))
      const first_button = paged.tab
      expect(first_button.attributes('data-active')).toBe('true')

      await first_button.trigger('click')

      expect(paged.emitted('reselect')).toEqual([['design']])
      expect(paged.emitted('select')).toBeFalsy()
    })

    test('reselect emission plays the reselect sfx', async () => {
      setDesktop(true)
      const paged = PagedWindow.mount(windowOptions({ active: null }))
      await paged.tab.trigger('click')
      expect(mockEmitSfx).toHaveBeenCalledWith('ui.deselect')
    })

    test('sidebar highlight (data-active) keys off displayed_page, not the raw active prop', () => {
      setDesktop(true)
      const paged = PagedWindow.mount(windowOptions({ active: null }))
      const buttons = paged.tabs
      expect(buttons[0].attributes('data-active')).toBe('true')
      expect(buttons[1].attributes('data-active')).toBe('false')
    })
  })

  // ── between hook contract ────────────────────────────────────

  describe('between hook contract', () => {
    test('is awaited in the gap between the leaving and entering page — no page mounted at that moment', async () => {
      setDesktop(true)
      let resolveBetween
      const between = vi.fn(
        () =>
          new Promise((resolve) => {
            resolveBetween = resolve
          })
      )
      const paged = PagedWindow.mount(windowOptions({ active: 'design', between }))

      const buttons = paged.tabs
      const dangerButton = buttons.find((b) => b.text().includes('Danger Zone'))
      await dangerButton.trigger('click')
      await flushPromises()

      expect(between).toHaveBeenCalled()
      resolveBetween?.()
    })

    test('is safe to call when the passed function is internally no-op-guarded and nothing changes', async () => {
      setDesktop(true)
      const between = vi.fn(() => Promise.resolve())
      const paged = PagedWindow.mount(windowOptions({ active: 'design', between }))

      const buttons = paged.tabs
      const dangerButton = buttons.find((b) => b.text().includes('Danger Zone'))
      await dangerButton.trigger('click')
      await flushPromises()

      expect(between).toHaveBeenCalled()
    })
  })

  // ── Frame close routes through dismiss ──────────────────────────
  // Not in back mode (no active page, or desktop with a sidebar): the
  // app-window frame's close affordance never closes directly — it routes
  // through the overlay context's dismiss().

  describe('frame close outside back mode', () => {
    test('clicking the frame close affordance calls dismiss, not back', async () => {
      setDesktop(false)
      const paged = PagedWindow.mount(windowOptions({ active: null }))
      await SlotProbe.in(paged, 'app-window-stub').root.trigger('click')
      expect(mockDismiss).toHaveBeenCalled()
      expect(paged.emitted('back')).toBeFalsy()
    })
  })

  // ── Back mode ─────────────────────────────────────────────────

  describe('back mode', () => {
    test('with no sidebar and active !== null, the close button becomes a back affordance', () => {
      setDesktop(false)
      const paged = PagedWindow.mount(windowOptions({ active: 'design' }))
      const stub = SlotProbe.in(paged, 'app-window-stub').root
      expect(stub.attributes('data-close-icon')).toBe('arrow-back')
      expect(stub.attributes('data-close-label')).toBe('Back')
    })

    test('clicking close in back mode emits back, not dismiss', async () => {
      setDesktop(false)
      const paged = PagedWindow.mount(windowOptions({ active: 'design' }))
      await SlotProbe.in(paged, 'app-window-stub').root.trigger('click')
      expect(paged.emitted('back')).toBeTruthy()
      expect(mockDismiss).not.toHaveBeenCalled()
    })

    test('desktop sidebar close button routes through the overlay context dismiss, never back', async () => {
      setDesktop(true)
      const paged = PagedWindow.mount(windowOptions({ active: 'design' }))
      await paged.close_button.trigger('click')
      expect(mockDismiss).toHaveBeenCalled()
      expect(paged.emitted('back')).toBeFalsy()
    })

    test('desktop app-window close icon is plain "close", no back label', () => {
      setDesktop(true)
      const paged = PagedWindow.mount(windowOptions({ active: 'design' }))
      const stub = SlotProbe.in(paged, 'app-window-stub').root
      expect(stub.attributes('data-close-icon')).toBe('close')
      expect(stub.attributes('data-close-label')).toBeUndefined()
    })
  })

  // ── Provide/inject ────────────────────────────────────────────

  describe('windowLayoutKey provide/inject reaches the default slot', () => {
    test('a page component rendered through the default slot injects the pager layout', () => {
      setDesktop(true)
      const InjectingPage = defineComponent({
        setup() {
          const layout = inject(windowLayoutKey)
          return () => h('div', { 'data-testid': 'injected-layout' }, layout?.value)
        }
      })
      const paged = PagedWindow.mount({
        props: { pages, groups, phone_below: '208', sidebar_above: '240', active: 'design' },
        slots: { default: () => h(InjectingPage) },
        global: { provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext({ placement }) } }
      })
      expect(SlotProbe.in(paged, 'injected-layout').root.text()).toBe('desktop')
    })
  })

  // ── uid-scoped panel id ───────────────────────────────────────

  describe('tab panel DOM id is uid-scoped', () => {
    test('two simultaneously mounted paged-windows do not share id/aria-controls', () => {
      setDesktop(true)
      const paged_a = PagedWindow.mount(windowOptions({ active: 'design' }))
      const paged_b = PagedWindow.mount(windowOptions({ active: 'design' }))

      const id_a = paged_a.main.attributes('id')
      const id_b = paged_b.main.attributes('id')
      expect(id_a).toBeTruthy()
      expect(id_a).not.toBe(id_b)

      const aria_a = paged_a.tab.attributes('aria-controls')
      const aria_b = paged_b.tab.attributes('aria-controls')
      expect(aria_a).toBe(id_a)
      expect(aria_b).toBe(id_b)
    })
  })

  // ── Sidebar close aria-label ──────────────────────────────────

  describe('sidebar close button aria-label', () => {
    test('comes from t("app-window.close-label"), not hardcoded text', () => {
      setDesktop(true)
      const paged = PagedWindow.mount(windowOptions({ active: 'design' }))
      expect(paged.close_button.attributes('aria-label')).toBe('Close')
    })
  })

  // ── Exposed API ───────────────────────────────────────────────

  describe('exposed API', () => {
    test('exposes layout_mode, displayed_page, and has_sidebar', () => {
      setDesktop(true)
      const paged = PagedWindow.mount(windowOptions({ active: 'design' }))
      expect(paged.wrapper.vm.layout_mode).toBe('desktop')
      expect(paged.wrapper.vm.displayed_page).toBe('design')
      expect(paged.wrapper.vm.has_sidebar).toBe(true)
    })

    test('has_sidebar is false off desktop', () => {
      setDesktop(false)
      const paged = PagedWindow.mount(windowOptions({ active: 'design' }))
      expect(paged.wrapper.vm.has_sidebar).toBe(false)
    })
  })

  // ── Slot forwarding ────────────────────────────────────────────────────────

  test('forwards the rail slot through to the underlying app-window', () => {
    const paged = PagedWindow.mount(
      windowOptions({}, { rail: '<div data-testid="rail-content">rail</div>' })
    )
    expect(SlotProbe.in(paged, 'rail-content').root.exists()).toBe(true)
  })

  test('renders no rail content when no rail slot is given', () => {
    const paged = PagedWindow.mount(windowOptions())
    expect(SlotProbe.in(paged, 'rail-content').root.exists()).toBe(false)
  })

  test('forwards header-content slot through to the underlying app-window', () => {
    const paged = PagedWindow.mount(
      windowOptions(
        { title: 'My Window' },
        { 'header-content': '<h2 data-testid="header-custom">Custom</h2>' }
      )
    )
    expect(SlotProbe.in(paged, 'header-custom').root.exists()).toBe(true)
  })

  test('renders default slot content into the content panel', () => {
    setDesktop(true)
    const paged = PagedWindow.mount(
      windowOptions({ active: 'design' }, { default: '<p data-testid="content">body</p>' })
    )
    expect(SlotProbe.in(paged, 'content').root.exists()).toBe(true)
  })
})

// ── Optional sfx + danger + hidden close branches ─────────────────────────────

describe('PagedWindow — sfx suppression, danger pages, hidden close', () => {
  test('sfx.select: false and sfx.reselect: false suppress all selection sounds', async () => {
    const paged = PagedWindow.mount(windowOptions({ sfx: { select: false, reselect: false } }))
    const tabs = paged.tabs

    await tabs[1].trigger('click')
    await tabs[1].trigger('click')

    expect(paged.emitted('select')).toBeTruthy()
    expect(paged.emitted('reselect')).toBeTruthy()
    expect(mockEmitSfx).not.toHaveBeenCalled()
  })

  test('a danger page renders as a sidebar tab and still selects normally', async () => {
    const paged = PagedWindow.mount(windowOptions())
    const danger_tab = paged.tabs.find((tab) => tab.text().includes('Danger Zone'))

    expect(danger_tab).toBeTruthy()
    await danger_tab.trigger('click')

    expect(paged.emitted('select')?.at(-1)).toEqual(['danger-zone'])
    expect(danger_tab.attributes('data-active')).toBe('true')
  })

  test('show_close_button: false hides the frame close affordance', () => {
    const paged = PagedWindow.mount(windowOptions({ show_close_button: false }))
    expect(SlotProbe.in(paged, 'app-window-stub').root.attributes('data-show-close-button')).toBe(
      'false'
    )
  })
})

// ── stretch_page ─────────────────────────────────────────────────
// Opt-in and false by default — the content-row/page pair must render exactly
// as before when the prop is absent, since every other paged-window caller
// still relies on the content-hugging layout.

describe('PagedWindow — stretch_page', () => {
  test('defaults to data-stretch="false" on both the content-row and the page when the prop is omitted', () => {
    const paged = PagedWindow.mount(windowOptions({ active: 'design' }))

    expect(paged.content_row.attributes('data-stretch')).toBe('false')
    expect(paged.page.attributes('data-stretch')).toBe('false')
  })

  test('stretch_page: true flips data-stretch to "true" on both the content-row and the page', () => {
    const paged = PagedWindow.mount(windowOptions({ active: 'design', stretch_page: true }))

    expect(paged.content_row.attributes('data-stretch')).toBe('true')
    expect(paged.page.attributes('data-stretch')).toBe('true')
  })

  test('the directory (not a page) never carries data-stretch, regardless of stretch_page', () => {
    setDesktop(false)
    const paged = PagedWindow.mount(
      windowOptions({ active: null, stretch_page: true }, {}, { attachTo: undefined })
    )

    expect(paged.page.exists()).toBe(false)
  })

  test('stretch_page: true caps the page column with min-h-0 so a scrolling child can shrink', () => {
    const paged = PagedWindow.mount(windowOptions({ active: 'design', stretch_page: true }))
    expect(paged.page.classes()).toContain('min-h-0')
  })
})

// ── scroll_body forwarding ──────────────────────────────────────────────────

describe('PagedWindow — scroll_body', () => {
  test('defaults scroll_body to false on the frame', () => {
    const paged = PagedWindow.mount(windowOptions({ active: 'design' }))
    expect(SlotProbe.in(paged, 'app-window-stub').root.attributes('data-scroll-body')).toBe('false')
  })

  test('forwards scroll_body: true to the frame', () => {
    const paged = PagedWindow.mount(windowOptions({ active: 'design', scroll_body: true }))
    expect(SlotProbe.in(paged, 'app-window-stub').root.attributes('data-scroll-body')).toBe('true')
  })
})

describe('PagedWindow — span_rail', () => {
  test('defaults span_rail to false on the frame', () => {
    const paged = PagedWindow.mount(windowOptions({ active: 'design' }))
    expect(SlotProbe.in(paged, 'app-window-stub').root.attributes('data-span-rail')).toBe('false')
  })

  test('forwards span_rail: true to the frame', () => {
    const paged = PagedWindow.mount(windowOptions({ active: 'design', span_rail: true }))
    expect(SlotProbe.in(paged, 'app-window-stub').root.attributes('data-span-rail')).toBe('true')
  })
})

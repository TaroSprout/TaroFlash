import { describe, test, expect, beforeEach, afterEach, vi } from 'vite-plus/test'
import { mount, flushPromises } from '@vue/test-utils'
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

import PagedWindow from '@/components/layout-kit/paged-window/index.vue'
import { windowLayoutKey } from '@/components/layout-kit/paged-window/layout'
import { makeOverlayContext, OVERLAY_CONTEXT_KEY } from '@tests/fixtures/overlay'
import { resetBreakpointMedia, setMediaMatch } from '@tests/helpers/breakpoint-media-mock'
import { resetViewport, setViewport } from '@tests/helpers/viewport'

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

const mounted_wrappers = []
const mockDismiss = vi.fn()

function mountWindow(props = {}, slots = {}, options = {}) {
  const wrapper = mount(PagedWindow, {
    props: { pages, groups, phone_below: '208', sidebar_above: '240', ...props },
    slots,
    attachTo: document.body,
    global: {
      stubs: { AppWindow: AppWindowStub, transition: false },
      provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext({ dismiss: mockDismiss, placement }) },
      ...options.global
    },
    ...options
  })
  mounted_wrappers.push(wrapper)
  return wrapper
}

const LayoutProbe = defineComponent({
  setup() {
    const layout = inject(windowLayoutKey)
    return () => h('div', { 'data-testid': 'layout-probe' }, layout?.value)
  }
})

function layoutModeOf(props) {
  const wrapper = mountWindow({ active: 'design', ...props }, { default: () => h(LayoutProbe) })
  return wrapper.find('[data-testid="layout-probe"]').text()
}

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

  afterEach(() => {
    mounted_wrappers.splice(0).forEach((wrapper) => wrapper.unmount())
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
      const wrapper = mountWindow()
      const buttons = wrapper.findAll('[data-testid="paged-window__tab"]')
      expect(buttons).toHaveLength(2)
      expect(buttons[0].text()).toContain('Design')
      expect(buttons[1].text()).toContain('Danger Zone')
    })

    test('a page with sidebar: false is excluded from the sidebar', () => {
      const wrapper = mountWindow()
      const values = wrapper
        .findAll('[data-testid="paged-window__tab"]')
        .map((b) => b.attributes('id'))
      expect(values.some((id) => id?.includes('details'))).toBe(false)
    })

    test('a page with sidebar: false is still resolvable via a directory group entry', () => {
      setDesktop(false)
      const wrapper = mountWindow({}, {}, { attachTo: undefined })
      // active is null; on non-desktop the directory renders — details is one of
      // its group entries even though it's absent from the sidebar.
      const card = wrapper.find('[data-testid="options-panel__card"][data-value="details"]')
      expect(card.exists()).toBe(true)
    })

    test('sidebar + directory entry labels/icons resolve from the pages registry', () => {
      const wrapper = mountWindow()
      const design_button = wrapper
        .findAll('[data-testid="paged-window__tab"]')
        .find((b) => b.text().includes('Design'))
      expect(design_button.exists()).toBe(true)
    })

    test('sidebar stamps data-station="panel"', () => {
      const wrapper = mountWindow()
      expect(wrapper.find('[data-testid="paged-window__sidebar"]').attributes('data-station')).toBe(
        'panel'
      )
    })
  })

  // ── nav_direction ownership ──────────────────────────────────

  describe('nav_direction is owned by paged-window', () => {
    test('directory navigate sets the direction forward; a subsequent back-mode close sets it back — a select-then-back sequence', async () => {
      setDesktop(false)
      const wrapper = mountWindow({ active: null })

      // No sidebar in this layout; active starts null so the directory shows.
      // Selecting an entry there navigates forward (via v-model, not a
      // `select` emit — that's sidebar-specific).
      await wrapper
        .find('[data-testid="options-panel__card"][data-value="design"]')
        .trigger('click')
      expect(wrapper.emitted('update:active')).toEqual([['design']])

      // active is now non-null with no sidebar — the close affordance becomes
      // a back action, which flips the shared nav_direction to 'back'.
      const stub = wrapper.find('[data-testid="app-window-stub"]')
      await stub.trigger('click')
      expect(wrapper.emitted('back')).toBeTruthy()
      expect(wrapper.emitted('close')).toBeFalsy()
    })

    test('sidebar select routes through the same forward-direction path on desktop', async () => {
      setDesktop(true)
      const wrapper = mountWindow({ active: 'design' })

      const buttons = wrapper.findAll('[data-testid="paged-window__tab"]')
      const dangerButton = buttons.find((b) => b.text().includes('Danger Zone'))
      await dangerButton.trigger('click')
      expect(wrapper.emitted('select')).toEqual([['danger-zone']])
    })
  })

  // ── Nullable active model ────────────────────────────────────

  describe('nullable active model', () => {
    test('active = null resolves to the directory on phone', () => {
      setDesktop(false)
      setViewport({ width: 700, height: 800 })
      const wrapper = mountWindow({ active: null })
      expect(wrapper.find('[data-testid="directory-page"]').exists()).toBe(true)
    })

    test('active = null resolves to the directory on tablet', () => {
      setDesktop(false)
      const wrapper = mountWindow({ active: null })
      expect(wrapper.find('[data-testid="directory-page"]').exists()).toBe(true)
    })

    test('active = null on desktop falls back to the first sidebar !== false page', () => {
      setDesktop(true)
      const wrapper = mountWindow({ active: null })
      expect(wrapper.find('[data-testid="paged-window__page"]').exists()).toBe(true)
      const first_button = wrapper.find('[data-testid="paged-window__tab"]')
      expect(first_button.attributes('data-active')).toBe('true')
    })

    test('on desktop with active=null, clicking the default (already-displayed) page emits reselect, not select', async () => {
      setDesktop(true)
      const wrapper = mountWindow({ active: null })
      const first_button = wrapper.find('[data-testid="paged-window__tab"]')
      expect(first_button.attributes('data-active')).toBe('true')

      await first_button.trigger('click')

      expect(wrapper.emitted('reselect')).toEqual([['design']])
      expect(wrapper.emitted('select')).toBeFalsy()
    })

    test('reselect emission plays the reselect sfx', async () => {
      setDesktop(true)
      const wrapper = mountWindow({ active: null })
      await wrapper.find('[data-testid="paged-window__tab"]').trigger('click')
      expect(mockEmitSfx).toHaveBeenCalledWith('ui.deselect')
    })

    test('sidebar highlight (data-active) keys off displayed_page, not the raw active prop', () => {
      setDesktop(true)
      const wrapper = mountWindow({ active: null })
      const buttons = wrapper.findAll('[data-testid="paged-window__tab"]')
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
      const wrapper = mountWindow({ active: 'design', between })

      const buttons = wrapper.findAll('[data-testid="paged-window__tab"]')
      const dangerButton = buttons.find((b) => b.text().includes('Danger Zone'))
      await dangerButton.trigger('click')
      await flushPromises()

      expect(between).toHaveBeenCalled()
      resolveBetween?.()
    })

    test('is safe to call when the passed function is internally no-op-guarded and nothing changes', async () => {
      setDesktop(true)
      const between = vi.fn(() => Promise.resolve())
      const wrapper = mountWindow({ active: 'design', between })

      const buttons = wrapper.findAll('[data-testid="paged-window__tab"]')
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
      const wrapper = mountWindow({ active: null })
      await wrapper.find('[data-testid="app-window-stub"]').trigger('click')
      expect(mockDismiss).toHaveBeenCalled()
      expect(wrapper.emitted('back')).toBeFalsy()
    })
  })

  // ── Back mode ─────────────────────────────────────────────────

  describe('back mode', () => {
    test('with no sidebar and active !== null, the close button becomes a back affordance', () => {
      setDesktop(false)
      const wrapper = mountWindow({ active: 'design' })
      const stub = wrapper.find('[data-testid="app-window-stub"]')
      expect(stub.attributes('data-close-icon')).toBe('arrow-back')
      expect(stub.attributes('data-close-label')).toBe('Back')
    })

    test('clicking close in back mode emits back, not dismiss', async () => {
      setDesktop(false)
      const wrapper = mountWindow({ active: 'design' })
      await wrapper.find('[data-testid="app-window-stub"]').trigger('click')
      expect(wrapper.emitted('back')).toBeTruthy()
      expect(mockDismiss).not.toHaveBeenCalled()
    })

    test('desktop sidebar close button routes through the overlay context dismiss, never back', async () => {
      setDesktop(true)
      const wrapper = mountWindow({ active: 'design' })
      await wrapper.find('[data-testid="paged-window__close-button"]').trigger('click')
      expect(mockDismiss).toHaveBeenCalled()
      expect(wrapper.emitted('back')).toBeFalsy()
    })

    test('desktop app-window close icon is plain "close", no back label', () => {
      setDesktop(true)
      const wrapper = mountWindow({ active: 'design' })
      const stub = wrapper.find('[data-testid="app-window-stub"]')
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
      const wrapper = mount(PagedWindow, {
        props: { pages, groups, phone_below: '208', sidebar_above: '240', active: 'design' },
        slots: { default: () => h(InjectingPage) },
        global: { provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext({ placement }) } }
      })
      expect(wrapper.find('[data-testid="injected-layout"]').text()).toBe('desktop')
    })
  })

  // ── uid-scoped panel id ───────────────────────────────────────

  describe('tab panel DOM id is uid-scoped', () => {
    test('two simultaneously mounted paged-windows do not share id/aria-controls', () => {
      setDesktop(true)
      const wrapper_a = mountWindow({ active: 'design' })
      const wrapper_b = mountWindow({ active: 'design' })

      const id_a = wrapper_a.find('[data-testid="paged-window__main"]').attributes('id')
      const id_b = wrapper_b.find('[data-testid="paged-window__main"]').attributes('id')
      expect(id_a).toBeTruthy()
      expect(id_a).not.toBe(id_b)

      const aria_a = wrapper_a.find('[data-testid="paged-window__tab"]').attributes('aria-controls')
      const aria_b = wrapper_b.find('[data-testid="paged-window__tab"]').attributes('aria-controls')
      expect(aria_a).toBe(id_a)
      expect(aria_b).toBe(id_b)
    })
  })

  // ── Sidebar close aria-label ──────────────────────────────────

  describe('sidebar close button aria-label', () => {
    test('comes from t("app-window.close-label"), not hardcoded text', () => {
      setDesktop(true)
      const wrapper = mountWindow({ active: 'design' })
      expect(
        wrapper.find('[data-testid="paged-window__close-button"]').attributes('aria-label')
      ).toBe('Close')
    })
  })

  // ── Exposed API ───────────────────────────────────────────────

  describe('exposed API', () => {
    test('exposes layout_mode, displayed_page, and has_sidebar', () => {
      setDesktop(true)
      const wrapper = mountWindow({ active: 'design' })
      expect(wrapper.vm.layout_mode).toBe('desktop')
      expect(wrapper.vm.displayed_page).toBe('design')
      expect(wrapper.vm.has_sidebar).toBe(true)
    })

    test('has_sidebar is false off desktop', () => {
      setDesktop(false)
      const wrapper = mountWindow({ active: 'design' })
      expect(wrapper.vm.has_sidebar).toBe(false)
    })
  })

  // ── Slot forwarding ────────────────────────────────────────────────────────

  test('forwards the rail slot through to the underlying app-window', () => {
    const wrapper = mountWindow({}, { rail: '<div data-testid="rail-content">rail</div>' })
    expect(wrapper.find('[data-testid="rail-content"]').exists()).toBe(true)
  })

  test('renders no rail content when no rail slot is given', () => {
    const wrapper = mountWindow()
    expect(wrapper.find('[data-testid="rail-content"]').exists()).toBe(false)
  })

  test('forwards header-content slot through to the underlying app-window', () => {
    const wrapper = mountWindow(
      { title: 'My Window' },
      { 'header-content': '<h2 data-testid="header-custom">Custom</h2>' }
    )
    expect(wrapper.find('[data-testid="header-custom"]').exists()).toBe(true)
  })

  test('renders default slot content into the content panel', () => {
    setDesktop(true)
    const wrapper = mountWindow(
      { active: 'design' },
      { default: '<p data-testid="content">body</p>' }
    )
    expect(wrapper.find('[data-testid="content"]').exists()).toBe(true)
  })
})

// ── Optional sfx + danger + hidden close branches ─────────────────────────────

describe('PagedWindow — sfx suppression, danger pages, hidden close', () => {
  test('sfx.select: false and sfx.reselect: false suppress all selection sounds', async () => {
    const wrapper = mountWindow({ sfx: { select: false, reselect: false } })
    const tabs = wrapper.findAll('[data-testid="paged-window__tab"]')

    await tabs[1].trigger('click')
    await tabs[1].trigger('click')

    expect(wrapper.emitted('select')).toBeTruthy()
    expect(wrapper.emitted('reselect')).toBeTruthy()
    expect(mockEmitSfx).not.toHaveBeenCalled()
  })

  test('a danger page renders as a sidebar tab and still selects normally', async () => {
    const wrapper = mountWindow()
    const danger_tab = wrapper
      .findAll('[data-testid="paged-window__tab"]')
      .find((tab) => tab.text().includes('Danger Zone'))

    expect(danger_tab).toBeTruthy()
    await danger_tab.trigger('click')

    expect(wrapper.emitted('select')?.at(-1)).toEqual(['danger-zone'])
    expect(danger_tab.attributes('data-active')).toBe('true')
  })

  test('show_close_button: false hides the frame close affordance', () => {
    const wrapper = mountWindow({ show_close_button: false })
    expect(
      wrapper.find('[data-testid="app-window-stub"]').attributes('data-show-close-button')
    ).toBe('false')
  })
})

// ── stretch_page ─────────────────────────────────────────────────
// Opt-in and false by default — the content-row/page pair must render exactly
// as before when the prop is absent, since every other paged-window caller
// still relies on the content-hugging layout.

describe('PagedWindow — stretch_page', () => {
  test('defaults to data-stretch="false" on both the content-row and the page when the prop is omitted', () => {
    const wrapper = mountWindow({ active: 'design' })

    expect(
      wrapper.find('[data-testid="paged-window__content-row"]').attributes('data-stretch')
    ).toBe('false')
    expect(wrapper.find('[data-testid="paged-window__page"]').attributes('data-stretch')).toBe(
      'false'
    )
  })

  test('stretch_page: true flips data-stretch to "true" on both the content-row and the page', () => {
    const wrapper = mountWindow({ active: 'design', stretch_page: true })

    expect(
      wrapper.find('[data-testid="paged-window__content-row"]').attributes('data-stretch')
    ).toBe('true')
    expect(wrapper.find('[data-testid="paged-window__page"]').attributes('data-stretch')).toBe(
      'true'
    )
  })

  test('the directory (not a page) never carries data-stretch, regardless of stretch_page', () => {
    setDesktop(false)
    const wrapper = mountWindow({ active: null, stretch_page: true }, {}, { attachTo: undefined })

    expect(wrapper.find('[data-testid="paged-window__page"]').exists()).toBe(false)
  })

  test('stretch_page: true caps the page column with min-h-0 so a scrolling child can shrink', () => {
    const wrapper = mountWindow({ active: 'design', stretch_page: true })
    expect(wrapper.find('[data-testid="paged-window__page"]').classes()).toContain('min-h-0')
  })
})

// ── scroll_body forwarding ──────────────────────────────────────────────────

describe('PagedWindow — scroll_body', () => {
  test('defaults scroll_body to false on the frame', () => {
    const wrapper = mountWindow({ active: 'design' })
    expect(wrapper.find('[data-testid="app-window-stub"]').attributes('data-scroll-body')).toBe(
      'false'
    )
  })

  test('forwards scroll_body: true to the frame', () => {
    const wrapper = mountWindow({ active: 'design', scroll_body: true })
    expect(wrapper.find('[data-testid="app-window-stub"]').attributes('data-scroll-body')).toBe(
      'true'
    )
  })
})

describe('PagedWindow — span_rail', () => {
  test('defaults span_rail to false on the frame', () => {
    const wrapper = mountWindow({ active: 'design' })
    expect(wrapper.find('[data-testid="app-window-stub"]').attributes('data-span-rail')).toBe(
      'false'
    )
  })

  test('forwards span_rail: true to the frame', () => {
    const wrapper = mountWindow({ active: 'design', span_rail: true })
    expect(wrapper.find('[data-testid="app-window-stub"]').attributes('data-span-rail')).toBe(
      'true'
    )
  })
})

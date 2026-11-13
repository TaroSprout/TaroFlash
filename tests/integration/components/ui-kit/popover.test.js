import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { mount, flushPromises } from '@vue/test-utils'
import { createApp, defineComponent, h, nextTick, ref } from 'vue'
import { useFloating } from '@floating-ui/vue'
import UiPopover from '@/components/ui-kit/popover.vue'
import { mountOverlayLayers } from '@tests/helpers/overlay-layers'
import { createTestingPinia } from '@pinia/testing'
import { useLightDismiss } from '@/components/overlay/use-light-dismiss'
import { useLayerFocus } from '@/components/overlay/use-layer-focus'
import { useOverlayStore } from '@/stores/overlay-stack'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

// Mutable state objects shared between the mock factory and the tests.
// vi.hoisted runs before module imports so Vue's ref() is not available here —
// plain objects with a `.value` property work just as well for the mock.
const { floatingState } = vi.hoisted(() => {
  const floatingState = {
    placement: { value: 'top' },
    middlewareData: { value: {} },
    floatingStyles: { value: {} }
  }
  return { floatingState }
})

const { sizeMock } = vi.hoisted(() => ({
  sizeMock: vi.fn(() => ({}))
}))

vi.mock('@floating-ui/vue', () => ({
  useFloating: vi.fn(() => ({
    placement: floatingState.placement,
    middlewareData: floatingState.middlewareData,
    floatingStyles: floatingState.floatingStyles
  })),
  shift: vi.fn(() => ({})),
  flip: vi.fn(() => ({})),
  autoUpdate: vi.fn(),
  arrow: vi.fn(() => ({})),
  offset: vi.fn(() => ({})),
  hide: vi.fn(() => ({})),
  size: sizeMock
}))

// ── Helpers ───────────────────────────────────────────────────────────────────

// Integration tests run in Chromium browser mode. <Teleport> and <Transition>
// are Vue built-ins that shallowMount stubs away, preventing content from
// rendering. We use full mount + attachTo: document.body so the component tree
// is inserted into the live document and wrapper.find() traverses it fully.

let pinia

const wrappers = []

function mountPopover(props = {}, slots = {}, mountOptions = {}) {
  const wrapper = mount(UiPopover, {
    props,
    slots,
    attachTo: document.body,
    ...mountOptions,
    global: { ...mountOptions.global, plugins: [pinia, ...(mountOptions.global?.plugins ?? [])] }
  })
  wrappers.push(wrapper)
  return wrapper
}

let dismiss_app

function tap(target) {
  const init = { bubbles: true, cancelable: true, composed: true }
  target.dispatchEvent(new PointerEvent('pointerdown', init))
  target.dispatchEvent(new MouseEvent('mousedown', init))
  target.dispatchEvent(new PointerEvent('pointerup', init))
  target.dispatchEvent(new MouseEvent('mouseup', init))
  target.dispatchEvent(new MouseEvent('click', init))
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('UiPopover', () => {
  beforeEach(() => {
    pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
    dismiss_app = createApp({
      setup() {
        useLightDismiss()
        return () => null
      }
    })
    dismiss_app.use(pinia)
    dismiss_app.mount(document.createElement('div'))
    mountOverlayLayers()
    floatingState.placement.value = 'top'
    floatingState.middlewareData.value = {}
    useFloating.mockClear()
    sizeMock.mockClear()
  })

  afterEach(() => {
    dismiss_app.unmount()
    wrappers.forEach((w) => w.unmount())
    wrappers.length = 0
    document.body.innerHTML = ''
  })

  // ── Structure ──────────────────────────────────────────────────────────────

  test('renders the container element', () => {
    const wrapper = mountPopover()
    expect(wrapper.find('[data-testid="ui-kit-popover-container"]').exists()).toBe(true)
  })

  // ── open prop — popover visibility ─────────────────────────────────────────

  test('popover is not visible when open=false and mode=click', () => {
    const wrapper = mountPopover({ open: false, mode: 'click' })
    expect(wrapper.find('[data-testid="ui-kit-popover"]').exists()).toBe(false)
  })

  test('popover is visible when open=true and mode=click', () => {
    const wrapper = mountPopover({ open: true, mode: 'click' })
    expect(wrapper.find('[data-testid="ui-kit-popover"]').exists()).toBe(true)
  })

  test('popover is always rendered when mode=hover', () => {
    const wrapper = mountPopover({ open: false, mode: 'hover' })
    expect(wrapper.find('[data-testid="ui-kit-popover"]').exists()).toBe(true)
  })

  // ── arrow rendering ────────────────────────────────────────────────────────

  test('renders arrow element by default (use_arrow=true)', () => {
    const wrapper = mountPopover({ open: true })
    expect(wrapper.find('[data-testid="ui-kit-popover__arrow"]').exists()).toBe(true)
  })

  test('does not render arrow when use_arrow=false', () => {
    const wrapper = mountPopover({ open: true, use_arrow: false })
    expect(wrapper.find('[data-testid="ui-kit-popover__arrow"]').exists()).toBe(false)
  })

  // ── arrow slot ─────────────────────────────────────────────────────────────

  test('custom arrow slot renders in place of the default arrow', () => {
    const wrapper = mountPopover(
      { open: true },
      { arrow: '<div data-testid="custom-arrow">▲</div>' }
    )
    expect(wrapper.find('[data-testid="custom-arrow"]').exists()).toBe(true)
  })

  // ── arrowStyle — staticSide placement ─────────────────────────────────────

  test('arrowStyle sets bottom offset for top placement', () => {
    floatingState.placement.value = 'top'
    const wrapper = mountPopover({ open: true })
    const arrowEl = wrapper.find('[data-testid="ui-kit-popover__arrow"]')
    expect(arrowEl.attributes('style')).toContain('bottom: -10px')
  })

  test('arrowStyle sets top offset for bottom placement', () => {
    floatingState.placement.value = 'bottom'
    const wrapper = mountPopover({ open: true })
    const arrowEl = wrapper.find('[data-testid="ui-kit-popover__arrow"]')
    expect(arrowEl.attributes('style')).toContain('top: -10px')
  })

  test('arrowStyle sets right offset for left placement', () => {
    floatingState.placement.value = 'left'
    const wrapper = mountPopover({ open: true })
    const arrowEl = wrapper.find('[data-testid="ui-kit-popover__arrow"]')
    expect(arrowEl.attributes('style')).toContain('right: -10px')
  })

  test('arrowStyle sets left offset for right placement', () => {
    floatingState.placement.value = 'right'
    const wrapper = mountPopover({ open: true })
    const arrowEl = wrapper.find('[data-testid="ui-kit-popover__arrow"]')
    expect(arrowEl.attributes('style')).toContain('left: -10px')
  })

  // ── arrowStyle — x/y from middlewareData ──────────────────────────────────

  test('arrowStyle positions arrow using x from middlewareData', async () => {
    floatingState.placement.value = 'top'
    floatingState.middlewareData.value = { arrow: { x: 30 } }
    const wrapper = mountPopover({ open: true })
    await nextTick()
    const arrowEl = wrapper.find('[data-testid="ui-kit-popover__arrow"]')
    expect(arrowEl.attributes('style')).toContain('left: 30px')
  })

  test('arrowStyle positions arrow using y from middlewareData', async () => {
    floatingState.placement.value = 'right'
    floatingState.middlewareData.value = { arrow: { y: 15 } }
    const wrapper = mountPopover({ open: true })
    await nextTick()
    const arrowEl = wrapper.find('[data-testid="ui-kit-popover__arrow"]')
    expect(arrowEl.attributes('style')).toContain('top: 15px')
  })

  // ── anchor_rect — virtual reference element ─────────────────────────────────

  test('anchors against a virtual element returning the provided rect when anchor_rect is set', () => {
    const rect = new DOMRect(10, 20, 30, 40)
    mountPopover({ open: true, anchor_rect: rect })

    const reference = useFloating.mock.calls.at(-1)[0]
    expect(reference.value.getBoundingClientRect()).toBe(rect)
  })

  test('falls back to the trigger element when anchor_rect is not provided', () => {
    mountPopover({ open: true })

    const reference = useFloating.mock.calls.at(-1)[0]
    expect(reference.value).toBeInstanceOf(HTMLElement)
  })

  // ── close event on outside tap ─────────────────────────────────────────────

  test('emits close when a tap occurs outside the container (mode=click)', async () => {
    const wrapper = mountPopover({ open: false, mode: 'click' })
    await wrapper.setProps({ open: true })

    const outside = document.createElement('div')
    document.body.appendChild(outside)
    tap(outside)
    await flushPromises()

    outside.remove()

    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  test('the tap that dismisses the popover is swallowed', async () => {
    const wrapper = mountPopover({ open: false, mode: 'click' })
    await wrapper.setProps({ open: true })

    const outside = document.createElement('button')
    document.body.appendChild(outside)
    const seen = vi.fn()
    outside.addEventListener('click', seen)
    tap(outside)
    await flushPromises()

    outside.remove()
    expect(seen).not.toHaveBeenCalled()
  })

  test('a tap inside the panel does not emit close', async () => {
    const wrapper = mountPopover({ open: false, mode: 'click' })
    await wrapper.setProps({ open: true })

    tap(wrapper.find('[data-testid="ui-kit-popover"]').element)
    await flushPromises()

    expect(wrapper.emitted('close')).toBeFalsy()
  })

  test('a tap on the trigger does not emit close', async () => {
    const wrapper = mountPopover(
      { open: false, mode: 'click' },
      { trigger: '<button data-testid="popover-trigger">t</button>' }
    )
    await wrapper.setProps({ open: true })

    tap(wrapper.find('[data-testid="popover-trigger"]').element)
    await flushPromises()

    expect(wrapper.emitted('close')).toBeFalsy()
  })

  // ── anchor_el — a tap inside it never reads as outside ───────

  test('a tap inside anchor_el does not emit close and reaches the anchor', async () => {
    const anchor = document.createElement('button')
    document.body.appendChild(anchor)
    const seen = vi.fn()
    anchor.addEventListener('click', seen)

    const wrapper = mountPopover({ open: false, mode: 'click', anchor_el: anchor })
    await wrapper.setProps({ open: true })

    tap(anchor)
    await flushPromises()

    anchor.remove()
    expect(wrapper.emitted('close')).toBeFalsy()
    expect(seen).toHaveBeenCalledTimes(1)
  })

  test('a tap outside both the container and anchor_el still emits close', async () => {
    const anchor = document.createElement('button')
    document.body.appendChild(anchor)

    const wrapper = mountPopover({ open: false, mode: 'click', anchor_el: anchor })
    await wrapper.setProps({ open: true })

    const outside = document.createElement('div')
    document.body.appendChild(outside)
    tap(outside)
    await flushPromises()

    anchor.remove()
    outside.remove()
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  test('a press outside an open popover does not move focus to an outside input', async () => {
    const input = document.createElement('input')
    document.body.appendChild(input)
    const wrapper = mountPopover({ open: false, mode: 'click' })
    await wrapper.setProps({ open: true })
    const init = { bubbles: true, cancelable: true, composed: true }

    input.dispatchEvent(new PointerEvent('pointerdown', init))
    const down = new MouseEvent('mousedown', init)
    input.dispatchEvent(down)

    expect(down.defaultPrevented).toBe(true)
    expect(document.activeElement).not.toBe(input)
  })

  test('esc on a teleported popover with anchor_el returns focus to the anchor', async () => {
    const focus_app = createApp({
      setup() {
        useLayerFocus()
        return () => null
      }
    })
    focus_app.use(pinia)
    focus_app.mount(document.createElement('div'))
    const anchor = document.createElement('button')
    anchor.dataset.testid = 'popover-external-anchor'
    document.body.appendChild(anchor)

    const wrapper = mountPopover({ open: false, mode: 'click', teleport: true, anchor_el: anchor })
    await wrapper.setProps({ open: true })
    await flushPromises()
    const panel = document.body.querySelector('[data-testid="ui-kit-popover"]')
    expect(panel.contains(document.activeElement)).toBe(true)

    await useOverlayStore().layers[0].requestClose('esc')
    await wrapper.setProps({ open: false })
    await flushPromises()

    const focused = document.activeElement
    focus_app.unmount()
    expect(focused).toBe(anchor)
  })

  // ── open prop and layer stay in sync ─────────────────────────

  test('opening registers a light layer and closing the prop removes it', async () => {
    const store = useOverlayStore()
    const wrapper = mountPopover({ open: false, mode: 'click' })
    expect(store.layers).toHaveLength(0)

    await wrapper.setProps({ open: true })
    expect(store.layers).toHaveLength(1)
    expect(store.layers[0].kind).toBe('light')

    await wrapper.setProps({ open: false })
    expect(store.layers).toHaveLength(0)
  })

  test('closing the prop does not emit close', async () => {
    const wrapper = mountPopover({ open: true, mode: 'click' })

    await wrapper.setProps({ open: false })

    expect(wrapper.emitted('close')).toBeFalsy()
  })

  test('a popover mounted open registers its layer straight away', () => {
    const store = useOverlayStore()
    mountPopover({ open: true, mode: 'click' })

    expect(store.layers).toHaveLength(1)
  })

  test('hover mode never registers a layer', async () => {
    const store = useOverlayStore()
    const wrapper = mountPopover({ open: false, mode: 'hover' })

    await wrapper.setProps({ open: true })

    expect(store.layers).toHaveLength(0)
  })

  test('closing and reopening the prop within one tick leaves exactly one live layer', async () => {
    const store = useOverlayStore()
    const wrapper = mountPopover({ open: true, mode: 'click' })

    await wrapper.setProps({ open: false })
    await wrapper.setProps({ open: true })
    await flushPromises()

    expect(store.layers).toHaveLength(1)
  })

  test('closing and reopening the prop does not emit close', async () => {
    const wrapper = mountPopover({ open: true, mode: 'click' })

    await wrapper.setProps({ open: false })
    await wrapper.setProps({ open: true })
    await flushPromises()

    expect(wrapper.emitted('close')).toBeFalsy()
  })

  test('own_layer=false registers no layer while open', async () => {
    const store = useOverlayStore()
    const wrapper = mountPopover({ open: false, mode: 'click', own_layer: false })

    await wrapper.setProps({ open: true })
    await flushPromises()

    expect(store.layers).toHaveLength(0)
  })

  test('own_layer=false mounted open registers no layer', () => {
    const store = useOverlayStore()
    mountPopover({ open: true, mode: 'click', own_layer: false })

    expect(store.layers).toHaveLength(0)
  })

  test('the layer is removed when the popover unmounts while open', () => {
    const store = useOverlayStore()
    const wrapper = mountPopover({ open: true, mode: 'click' })

    wrapper.unmount()

    expect(store.layers).toHaveLength(0)
  })

  test('opening a second popover displaces the first, whose parent then closes it', async () => {
    const Parent = defineComponent({
      props: ['id'],
      setup(props) {
        const open = ref(false)
        return () =>
          h('div', [
            h('button', { 'data-testid': `open-${props.id}`, onClick: () => (open.value = true) }),
            h(
              UiPopover,
              { open: open.value, onClose: () => (open.value = false) },
              { default: () => h('span', { 'data-testid': `panel-${props.id}` }) }
            )
          ])
      }
    })
    const a = mount(Parent, {
      props: { id: 'a' },
      attachTo: document.body,
      global: { plugins: [pinia] }
    })
    const b = mount(Parent, {
      props: { id: 'b' },
      attachTo: document.body,
      global: { plugins: [pinia] }
    })
    wrappers.push(a, b)

    await a.find('[data-testid="open-a"]').trigger('click')
    expect(a.find('[data-testid="panel-a"]').exists()).toBe(true)

    await b.find('[data-testid="open-b"]').trigger('click')
    await flushPromises()

    expect(b.find('[data-testid="panel-b"]').exists()).toBe(true)
    expect(a.find('[data-testid="panel-a"]').exists()).toBe(false)
    expect(useOverlayStore().layers).toHaveLength(1)
  })

  function mountStubbornParent() {
    const open = ref(false)
    const closes = ref(0)
    const Parent = defineComponent({
      setup() {
        return () =>
          h(UiPopover, {
            open: open.value,
            onClose: () => {
              closes.value++
              if (closes.value > 25) open.value = false
            }
          })
      }
    })
    wrappers.push(mount(Parent, { attachTo: document.body, global: { plugins: [pinia] } }))
    return { open, closes }
  }

  test('two popovers whose parents ignore close leave one layer and settle', async () => {
    const store = useOverlayStore()
    const a = mountStubbornParent()
    const b = mountStubbornParent()

    a.open.value = true
    await flushPromises()
    b.open.value = true
    await flushPromises()

    expect([a.closes.value, b.closes.value]).toEqual([1, 0])
    expect(store.layers).toHaveLength(1)
  })

  test('a displaced popover stays off the stack while open stays true and re-registers on false then true', async () => {
    const store = useOverlayStore()
    const a = mountStubbornParent()
    const b = mountStubbornParent()

    a.open.value = true
    await flushPromises()
    b.open.value = true
    await flushPromises()
    expect(store.layers).toHaveLength(1)
    const before = a.closes.value
    const b_before = b.closes.value

    await flushPromises()
    expect(store.layers).toHaveLength(1)
    expect(a.closes.value).toBe(before)

    a.open.value = false
    await flushPromises()
    a.open.value = true
    await flushPromises()

    expect(store.layers).toHaveLength(1)
    expect(b.closes.value).toBe(b_before + 1)
    expect(a.closes.value).toBe(before)
  })

  test('esc with a parent that ignores close leaves the layer unregistered', async () => {
    const store = useOverlayStore()
    const a = mountStubbornParent()
    a.open.value = true
    await flushPromises()

    await store.layers[0].requestClose('esc')
    await flushPromises()

    expect(a.closes.value).toBe(1)
    expect(store.layers).toHaveLength(0)
  })

  test('an outside press with a parent that ignores close leaves the layer unregistered', async () => {
    const store = useOverlayStore()
    const a = mountStubbornParent()
    a.open.value = true
    await flushPromises()

    tap(document.body)
    await flushPromises()

    expect(a.closes.value).toBe(1)
    expect(store.layers).toHaveLength(0)
  })

  test('esc closes the popover and emits close', async () => {
    const wrapper = mountPopover({ open: true, mode: 'click' })

    await useOverlayStore().layers[0].requestClose('esc')
    await flushPromises()

    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  // ── teleported layer class ────────────────────────────────────

  test('a teleported popover carries the teleported layer class', () => {
    mountPopover({ open: true, teleport: true })
    const panel = document.body.querySelector('[data-testid="ui-kit-popover"]')
    expect(panel.classList.contains('ui-kit-popover--teleported')).toBe(true)
  })

  test('a non-teleported popover does not carry the teleported layer class', () => {
    const wrapper = mountPopover({ open: true, teleport: false })
    const panel = wrapper.find('[data-testid="ui-kit-popover"]')
    expect(panel.classes()).not.toContain('ui-kit-popover--teleported')
  })

  // ── default (no teleport) — panel renders inline ───────────────────────────

  test('default: panel renders inside the container (not teleported)', () => {
    const wrapper = mountPopover({ open: true })
    // The panel must be a descendant of the container — content stays inline
    // when teleport is not set (default disabled teleport).
    const container = wrapper.find('[data-testid="ui-kit-popover-container"]')
    expect(container.find('[data-testid="ui-kit-popover"]').exists()).toBe(true)
  })

  // ── teleport=true — panel renders to body ─────────────────────────────────

  test('panel lands in the popovers layer when open=true with teleport=true', () => {
    mountPopover({ open: true, teleport: true })
    const layer = document.body.querySelector('[data-testid="overlay-layer-popovers"]')
    expect(layer.querySelector('[data-testid="ui-kit-popover"]')).not.toBeNull()
    for (const other_name of ['dialogs', 'toasts', 'notices']) {
      const other = document.body.querySelector(`[data-testid="overlay-layer-${other_name}"]`)
      expect(other.querySelector('[data-testid="ui-kit-popover"]')).toBeNull()
    }
  })

  test('panel is absent in the DOM when open=false with teleport=true', () => {
    mountPopover({ open: false, teleport: true })
    const panel = document.body.querySelector('[data-testid="ui-kit-popover"]')
    expect(panel).toBeNull()
  })

  // ── teleport + outside tap ─────────────────────────────────────────────────

  test('a tap outside closes a teleported popover', async () => {
    const wrapper = mountPopover({ open: false, mode: 'click', teleport: true })
    await wrapper.setProps({ open: true })

    const outside = document.createElement('div')
    document.body.appendChild(outside)
    tap(outside)
    await flushPromises()

    outside.remove()
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  test('a tap inside the teleported panel does NOT close the popover', async () => {
    const wrapper = mountPopover({ open: false, mode: 'click', teleport: true })
    await wrapper.setProps({ open: true })

    const panel = document.body.querySelector('[data-testid="ui-kit-popover"]')
    expect(panel).not.toBeNull()

    tap(panel)
    await flushPromises()

    expect(wrapper.emitted('close')).toBeFalsy()
  })

  // ── match_reference_width prop — size middleware wiring ─────────

  test('match_reference_width=true causes the size middleware to be included', () => {
    mountPopover({ open: true, match_reference_width: true })
    // The `size` middleware factory must have been called to build the middleware array
    expect(sizeMock).toHaveBeenCalledOnce()
  })

  test('match_reference_width=false (default) does NOT include the size middleware', () => {
    mountPopover({ open: true })
    expect(sizeMock).not.toHaveBeenCalled()
  })

  test('match_reference_width=false leaves the popover with no inline minWidth set', () => {
    // Without the size middleware the floating element carries no minWidth from
    // floating-ui — the mock returns empty floatingStyles so nothing is injected.
    const wrapper = mountPopover({ open: true, match_reference_width: false })
    const panel = wrapper.find('[data-testid="ui-kit-popover"]')
    const style = panel.attributes('style') ?? ''
    expect(style).not.toContain('min-width')
  })

  // ── teleport restates the trigger's palette, never a depth ────
  // Teleporting to <body> severs DOM inheritance for data-palette, so the
  // popover restates it explicitly on the teleported node. It no longer walks
  // an ancestor data-depth — that concept is gone.

  describe('teleported palette inheritance', () => {
    test('restates the trigger-ancestor data-palette on the teleported node when open', async () => {
      const Parent = defineComponent({
        setup() {
          return () =>
            h(
              'div',
              { 'data-palette': 'mint' },
              h(
                UiPopover,
                { teleport: true, open: true },
                { trigger: () => h('button', 'trigger'), default: () => 'content' }
              )
            )
        }
      })
      const wrapper = mount(Parent, { attachTo: document.body, global: { plugins: [pinia] } })
      wrappers.push(wrapper)
      await nextTick()

      const panel = document.body.querySelector('[data-testid="ui-kit-popover"]')
      expect(panel.getAttribute('data-palette')).toBe('mint')
    })

    test('the teleported node carries no data-depth attribute', () => {
      mountPopover({ open: true, teleport: true })
      const panel = document.body.querySelector('[data-testid="ui-kit-popover"]')
      expect(panel.hasAttribute('data-depth')).toBe(false)
    })

    test('non-teleported (inline) popovers get no inherited_context restated', () => {
      const wrapper = mountPopover({ open: true, teleport: false })
      const panel = wrapper.find('[data-testid="ui-kit-popover"]')
      expect(panel.attributes('data-palette')).toBeUndefined()
    })
  })

  describe('driver-based fade transition', () => {
    test('a transition_duration of 0 completes the enter fade instantly', async () => {
      const wrapper = mountPopover({ open: false, mode: 'click', transition_duration: 0 })
      await wrapper.setProps({ open: true })
      await flushPromises()

      const panel = wrapper.find('[data-testid="ui-kit-popover"]')
      expect(panel.exists()).toBe(true)
      expect(getComputedStyle(panel.element).opacity).toBe('1')
    })

    test('the popover panel never carries a Vue transition class', async () => {
      const wrapper = mountPopover({ open: false, mode: 'click', transition_duration: 0 })
      await wrapper.setProps({ open: true })
      await flushPromises()

      const panel = wrapper.find('[data-testid="ui-kit-popover"]')
      const classes = panel.classes()
      expect(classes.some((c) => c.startsWith('v-enter') || c.startsWith('v-leave'))).toBe(false)
    })

    test('closing resolves the leave fade and removes the panel from the DOM', async () => {
      const wrapper = mountPopover({ open: true, mode: 'click', transition_duration: 0 })
      await flushPromises()
      expect(wrapper.find('[data-testid="ui-kit-popover"]').exists()).toBe(true)

      await wrapper.setProps({ open: false })
      await flushPromises()

      expect(wrapper.find('[data-testid="ui-kit-popover"]').exists()).toBe(false)
    })
  })
})

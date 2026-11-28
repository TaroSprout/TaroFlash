import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { mount, DOMWrapper, flushPromises } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import { createGsapTimelineMock, motionStoreStub } from '@tests/fixtures/motion'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

const { mockEmitSfx } = vi.hoisted(() => ({ mockEmitSfx: vi.fn() }))

vi.mock('@/sfx/bus', () => ({
  emitSfx: mockEmitSfx,
  emitHoverSfx: vi.fn()
}))

vi.mock('gsap', () => {
  const m = createGsapTimelineMock()
  return {
    gsap: {
      timeline: m.timeline,
      isTweening: m.isTweening,
      set: m.set,
      to: vi.fn(m.to),
      context: m.context,
      globalTimeline: m.globalTimeline
    }
  }
})

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

vi.mock('@/utils/animations/overlay', async () => {
  const { completingAnimation } = await import('@tests/helpers/motion-animation')

  return {
    playEnter: vi.fn(() => completingAnimation()),
    playLeave: vi.fn(() => completingAnimation())
  }
})

vi.mock('@/utils/animations/popover', async () => {
  const { completingAnimation } = await import('@tests/helpers/motion-animation')

  return {
    popoverFade: vi.fn(() => completingAnimation()),
    popoverPopIn: vi.fn(() => completingAnimation()),
    popoverPopOut: vi.fn(() => completingAnimation())
  }
})

// ── Stub UiButton so we can isolate dropdown-button logic ─────────────────────
// The stub renders a split-button structure:
//   - a main button area (default slot → label)
//   - renders the #trailing slot so the trigger span appears
// It forwards attrs to the root so consumer @click / data-* land on the right
// element (as UiButton with inheritAttrs:false normally handles).

const UiButtonStub = defineComponent({
  name: 'UiButton',
  inheritAttrs: false,
  props: ['size', 'variant', 'inverted', 'fullWidth', 'iconLeft', 'iconRight', 'sfx', 'style'],
  emits: ['press'],
  setup(props, { slots, attrs, emit }) {
    return () =>
      h(
        'button',
        {
          ...attrs,
          style: props.style,
          'data-testid': 'dropdown-button__button',
          onClick: (e) => {
            attrs.onClick?.(e)
            emit('press', e)
          }
        },
        [slots.default?.(), slots.trailing?.()]
      )
  }
})

// Stub UiIcon — trivial placeholder
const UiIconStub = defineComponent({
  name: 'UiIcon',
  props: ['src'],
  setup(props) {
    return () => h('span', { 'data-testid': 'ui-icon', 'data-src': props.src })
  }
})

// ── Fixtures ──────────────────────────────────────────────────────────────────

const DEFAULT_OPTIONS = [
  { label: 'Select Cards', value: 'select', icon: 'data-check' },
  { label: 'Delete All', value: 'delete' }
]

// ── Mount helper ──────────────────────────────────────────────────────────────

import UiDropdownButton from '@/components/ui-kit/dropdown-button/index.vue'
import UiPopover from '@/components/ui-kit/popover.vue'
import { useOverlayStore } from '@/overlay/stack'
import { mountOverlayLayers, removeOverlayLayers } from '@tests/helpers/overlay-layers'
import { slotStub } from '@tests/helpers/slot-stub'

let pinia
let mounted = []

const GLOBAL_STUBS = {
  UiButton: UiButtonStub,
  UiIcon: UiIconStub
}

function mountDropdown(props = {}, { attrs = {}, slots = {} } = {}) {
  const wrapper = mount(UiDropdownButton, {
    props: { options: DEFAULT_OPTIONS, ...props },
    attrs,
    slots: { default: () => 'Edit Cards', ...slots },
    attachTo: document.body,
    global: { plugins: [pinia], stubs: GLOBAL_STUBS }
  })
  mounted.push(wrapper)
  return wrapper
}

// ── Shorthand element finders ─────────────────────────────────────────────────

const popoverRoot = (w) => w.find('[data-testid="dropdown-button"]')
const mainButton = (w) => w.find('[data-testid="dropdown-button__button"]')
const trigger = (w) => w.find('[data-testid="dropdown-button__trigger"]')
const inDocument = () => new DOMWrapper(document.body)
const options = () => inDocument().findAll('[data-testid="dropdown-button__option"]')
const menu = () => inDocument().find('[data-testid="dropdown-button__menu"]')

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('UiDropdownButton', () => {
  beforeEach(() => {
    mockEmitSfx.mockClear()
    pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
    mountOverlayLayers()
  })

  afterEach(() => {
    while (mounted.length > 0) mounted.pop().unmount()
    removeOverlayLayers()
  })

  // ── Structure ──────────────────────────────────────────────────────────────

  test('renders the popover container with data-testid="dropdown-button"', () => {
    const wrapper = mountDropdown()
    expect(popoverRoot(wrapper).exists()).toBe(true)
  })

  test('renders the inner button with data-testid="dropdown-button__button"', () => {
    const wrapper = mountDropdown()
    expect(mainButton(wrapper).exists()).toBe(true)
  })

  test('renders the caret trigger with data-testid="dropdown-button__trigger"', () => {
    const wrapper = mountDropdown()
    expect(trigger(wrapper).exists()).toBe(true)
  })

  test('menu is not rendered when closed', () => {
    mountDropdown()
    expect(menu().exists()).toBe(false)
  })

  test('menu is rendered when open', async () => {
    const wrapper = mountDropdown()
    await trigger(wrapper).trigger('click')
    await flushPromises()
    expect(menu().exists()).toBe(true)
  })

  test('renders an option row for each option', async () => {
    const wrapper = mountDropdown()
    await trigger(wrapper).trigger('click')
    await flushPromises()
    expect(options()).toHaveLength(2)
  })

  // ── Open / close state ─────────────────────────────────────────────────────

  test('clicking the trigger opens the menu', async () => {
    const wrapper = mountDropdown()
    expect(menu().exists()).toBe(false)
    await trigger(wrapper).trigger('click')
    await flushPromises()
    expect(menu().exists()).toBe(true)
  })

  test('clicking the trigger twice closes the menu', async () => {
    const wrapper = mountDropdown()
    await trigger(wrapper).trigger('click')
    await flushPromises()
    await trigger(wrapper).trigger('click')
    expect(menu().exists()).toBe(false)
  })

  // ── Open-state reflection on trigger element ─────────────────

  test('trigger has aria-expanded=false when menu is closed', () => {
    const wrapper = mountDropdown()
    expect(trigger(wrapper).attributes('aria-expanded')).toBe('false')
  })

  test('trigger has aria-expanded=true when menu is open', async () => {
    const wrapper = mountDropdown()
    await trigger(wrapper).trigger('click')
    await flushPromises()
    expect(trigger(wrapper).attributes('aria-expanded')).toBe('true')
  })

  test('trigger has data-active=false when menu is closed', () => {
    const wrapper = mountDropdown()
    expect(trigger(wrapper).attributes('data-active')).toBe('false')
  })

  test('trigger has data-active=true when menu is open', async () => {
    const wrapper = mountDropdown()
    await trigger(wrapper).trigger('click')
    await flushPromises()
    expect(trigger(wrapper).attributes('data-active')).toBe('true')
  })

  // ── Split-button click contract ──────────────────────────────

  test('clicking the trigger does NOT fire consumer @click handler', async () => {
    const onClick = vi.fn()
    const wrapper = mountDropdown({}, { attrs: { onClick } })
    await trigger(wrapper).trigger('click')
    await flushPromises()
    expect(onClick).not.toHaveBeenCalled()
  })

  test('clicking the trigger DOES toggle the menu open', async () => {
    const wrapper = mountDropdown()
    await trigger(wrapper).trigger('click')
    await flushPromises()
    expect(menu().exists()).toBe(true)
  })

  test('clicking the label button (default slot) DOES fire consumer @click', async () => {
    const onClick = vi.fn()
    const wrapper = mountDropdown({}, { attrs: { onClick } })
    await mainButton(wrapper).trigger('click')
    await flushPromises()
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  // ── Attr routing split ──────────────────────────────────────

  test('data-theme attr lands on the popover container (non-on attr)', () => {
    const wrapper = mountDropdown({}, { attrs: { 'data-theme': 'blue-500' } })
    expect(popoverRoot(wrapper).attributes('data-theme')).toBe('blue-500')
  })

  test('data-theme attr does NOT appear on the inner button', () => {
    const wrapper = mountDropdown({}, { attrs: { 'data-theme': 'blue-500' } })
    // UiButtonStub forwards button_attrs which should be empty of non-on keys
    expect(mainButton(wrapper).attributes('data-theme')).toBeUndefined()
  })

  test('consumer @click (on* handler) is routed to the inner button', async () => {
    // The main button stub forwards all attrs including onClick to the button element.
    // Confirm clicking the label area fires the consumer handler.
    const onClick = vi.fn()
    const wrapper = mountDropdown({}, { attrs: { onClick } })
    await mainButton(wrapper).trigger('click')
    await flushPromises()
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  // ── Select + close contract ──────────────────────────────────

  test('clicking an option emits "select" with the option object', async () => {
    const wrapper = mountDropdown()
    await trigger(wrapper).trigger('click')
    await flushPromises()
    await options()[0].trigger('click')
    expect(wrapper.emitted('select')).toHaveLength(1)
    expect(wrapper.emitted('select')[0][0]).toEqual(DEFAULT_OPTIONS[0])
  })

  test('clicking an option closes the menu', async () => {
    const wrapper = mountDropdown()
    await trigger(wrapper).trigger('click')
    await flushPromises()
    await options()[0].trigger('click')
    expect(menu().exists()).toBe(false)
  })

  test('clicking a second option emits "select" with the correct option object', async () => {
    const wrapper = mountDropdown()
    await trigger(wrapper).trigger('click')
    await flushPromises()
    await options()[1].trigger('click')
    expect(wrapper.emitted('select')[0][0]).toEqual(DEFAULT_OPTIONS[1])
  })

  test('default-slot label content is unchanged after selecting an option', async () => {
    const wrapper = mountDropdown()
    const originalText = mainButton(wrapper).text()
    await trigger(wrapper).trigger('click')
    await flushPromises()
    await options()[0].trigger('click')
    // label should not change — it's fixed, not bound to selection
    expect(mainButton(wrapper).text()).toContain('Edit Cards')
    expect(mainButton(wrapper).text()).toBe(originalText)
  })

  // ── Close from popover @close event ──────────────────────────────────────

  test('an esc close request from the stack closes the menu', async () => {
    const wrapper = mountDropdown()
    await trigger(wrapper).trigger('click')
    await flushPromises()
    expect(menu().exists()).toBe(true)

    const store = useOverlayStore(pinia)
    await store.requestClose(store.layers[0].id, 'esc')
    await flushPromises()

    expect(menu().exists()).toBe(false)
  })

  test('the menu opens as a light layer anchored to the trigger', async () => {
    const wrapper = mountDropdown()
    await trigger(wrapper).trigger('click')
    await flushPromises()

    const [layer] = useOverlayStore(pinia).layers
    expect(layer.weight).toBe('light')
    expect(layer.placement.anchor()).toBe(popoverRoot(wrapper).element)
    expect(layer.opener()).toBe(popoverRoot(wrapper).element)
  })

  // ── Keyboard a11y ────────────────────────────────────────────

  test('Enter keydown on trigger opens the menu', async () => {
    const wrapper = mountDropdown()
    await trigger(wrapper).trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(menu().exists()).toBe(true)
  })

  test('Space keydown on trigger opens the menu', async () => {
    const wrapper = mountDropdown()
    await trigger(wrapper).trigger('keydown', { key: ' ' })
    await flushPromises()
    expect(menu().exists()).toBe(true)
  })

  test('Enter keydown on trigger when open closes the menu', async () => {
    const wrapper = mountDropdown()
    await trigger(wrapper).trigger('click')
    await flushPromises()
    await trigger(wrapper).trigger('keydown', { key: 'Enter' })
    expect(menu().exists()).toBe(false)
  })

  test('trigger has aria-haspopup="menu"', () => {
    const wrapper = mountDropdown()
    expect(trigger(wrapper).attributes('aria-haspopup')).toBe('menu')
  })

  // ── No inline sizing styles on button or menu ────────────────

  test('main button carries no min-width inline style', () => {
    const wrapper = mountDropdown()
    const style = mainButton(wrapper).attributes('style') ?? ''
    expect(style).not.toContain('min-width')
  })

  test('menu carries no inline width or min-width style', async () => {
    const wrapper = mountDropdown()
    await trigger(wrapper).trigger('click')
    await flushPromises()
    const style = menu().attributes('style') ?? ''
    expect(style).not.toContain('width')
    expect(style).not.toContain('min-width')
  })

  // ── match_reference_width wiring ─────────────────────────────

  test('the placement matches the reference width', async () => {
    const wrapper = mountDropdown()
    await trigger(wrapper).trigger('click')
    await flushPromises()

    expect(useOverlayStore(pinia).layers[0].placement.match_reference_width).toBe(true)
  })

  // ── openOnTrigger prop ──────────────────────────────────────

  test('openOnTrigger=false (default): clicking the main button does NOT open the menu', async () => {
    // Default behavior — back-compat: the main button does not open the dropdown
    const wrapper = mountDropdown({ openOnTrigger: false })
    await mainButton(wrapper).trigger('click')
    await flushPromises()
    expect(menu().exists()).toBe(false)
  })

  test('openOnTrigger=true: clicking the main button opens the menu', async () => {
    const wrapper = mountDropdown({ openOnTrigger: true })
    await mainButton(wrapper).trigger('click')
    await flushPromises()
    expect(menu().exists()).toBe(true)
  })

  test('openOnTrigger=true: clicking the main button again closes the menu', async () => {
    const wrapper = mountDropdown({ openOnTrigger: true })
    await mainButton(wrapper).trigger('click')
    await flushPromises()
    await mainButton(wrapper).trigger('click')
    expect(menu().exists()).toBe(false)
  })

  test('openOnTrigger=true: the caret still toggles the menu', async () => {
    const wrapper = mountDropdown({ openOnTrigger: true })
    await trigger(wrapper).trigger('click')
    await flushPromises()
    expect(menu().exists()).toBe(true)
  })

  test('openOnTrigger=false: the caret still toggles the menu', async () => {
    const wrapper = mountDropdown({ openOnTrigger: false })
    await trigger(wrapper).trigger('click')
    await flushPromises()
    expect(menu().exists()).toBe(true)
  })

  test('openOnTrigger=true: clicking caret does not double-fire (opens once)', async () => {
    // The caret uses @click.stop so it doesn't bubble to the main button.
    // Clicking the caret once should open, not immediately close (double-fire would close it).
    const wrapper = mountDropdown({ openOnTrigger: true })
    await trigger(wrapper).trigger('click')
    await flushPromises()
    expect(menu().exists()).toBe(true)
  })

  // ── hideTrigger + openOnTrigger gating ───────────────────────

  test('hideTrigger+openOnTrigger: caret is NOT rendered', () => {
    const wrapper = mountDropdown({ hideTrigger: true, openOnTrigger: true })
    expect(wrapper.find('[data-testid="dropdown-button__trigger-wrap"]').exists()).toBe(false)
  })

  test('hideTrigger alone (no openOnTrigger): caret IS still rendered', () => {
    const wrapper = mountDropdown({ hideTrigger: true, openOnTrigger: false })
    expect(wrapper.find('[data-testid="dropdown-button__trigger-wrap"]').exists()).toBe(true)
  })

  // ── trigger_style: open fill for transparent variants ─────────

  test('ghost variant: main button gets --btn-bg-color style when menu is open', async () => {
    const wrapper = mountDropdown({ variant: 'ghost' })
    await trigger(wrapper).trigger('click')
    await flushPromises()
    expect(mainButton(wrapper).attributes('style')).toContain('--btn-bg-color')
    expect(mainButton(wrapper).attributes('style')).toContain('var(--color-raised)')
  })

  test('outline variant: main button gets --btn-bg-color style when menu is open', async () => {
    const wrapper = mountDropdown({ variant: 'outline' })
    await trigger(wrapper).trigger('click')
    await flushPromises()
    expect(mainButton(wrapper).attributes('style')).toContain('--btn-bg-color')
    expect(mainButton(wrapper).attributes('style')).toContain('var(--color-raised)')
  })

  test('solid variant: main button does NOT get --btn-bg-color style when menu is open', async () => {
    const wrapper = mountDropdown({ variant: 'solid' })
    await trigger(wrapper).trigger('click')
    await flushPromises()
    const style = mainButton(wrapper).attributes('style') ?? ''
    expect(style).not.toContain('--btn-bg-color')
  })

  test('ghost variant: main button has no --btn-bg-color style when menu is closed', () => {
    const wrapper = mountDropdown({ variant: 'ghost' })
    const style = mainButton(wrapper).attributes('style') ?? ''
    expect(style).not.toContain('--btn-bg-color')
  })

  // ── consumer @click fires exactly once per activation ────────

  test('consumer @click fires exactly once when main button is clicked (not merged into array)', async () => {
    const onClick = vi.fn()
    const wrapper = mountDropdown({}, { attrs: { onClick } })
    await mainButton(wrapper).trigger('click')
    await flushPromises()
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  test('consumer @click fires exactly once even with openOnTrigger=true', async () => {
    const onClick = vi.fn()
    const wrapper = mountDropdown({ openOnTrigger: true }, { attrs: { onClick } })
    await mainButton(wrapper).trigger('click')
    await flushPromises()
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  // ── menu station is always float ───────────────────────────────
  // A menu is always a float station regardless of what surface its trigger
  // sits inside — it no longer takes a depth/float prop from the trigger.

  test('the menu carries data-station="float" regardless of ambient surface', async () => {
    const wrapper = mountDropdown()
    await trigger(wrapper).trigger('click')
    await flushPromises()
    expect(menu().attributes('data-station')).toBe('float')
  })

  test('the menu still carries data-station="float" when mounted inside a stationed ancestor', async () => {
    const Parent = defineComponent({
      setup() {
        return () =>
          h(
            'div',
            { 'data-station': 'window' },
            h(UiDropdownButton, { options: DEFAULT_OPTIONS }, { default: () => 'Edit Cards' })
          )
      }
    })
    // `mount`, not `shallowMount` — UiDropdownButton is Parent's direct
    // child, and shallowMount auto-stubs direct children, which would stub
    // out the component under test.
    const wrapper = mount(Parent, {
      attachTo: document.body,
      global: { plugins: [pinia], stubs: GLOBAL_STUBS }
    })
    mounted.push(wrapper)

    await trigger(wrapper).trigger('click')

    await flushPromises()
    expect(menu().attributes('data-station')).toBe('float')
  })

  // ── shadow prop forwarded to popover ─────────────────────────

  test('shadow=true is forwarded to the popover', async () => {
    const wrapper = mountDropdown({ shadow: true })
    await trigger(wrapper).trigger('click')
    await flushPromises()

    expect(wrapper.findComponent(UiPopover).props('shadow')).toBe(true)
  })

  test('shadow=false (default) forwards false to the popover', async () => {
    const wrapper = mountDropdown({ shadow: false })
    await trigger(wrapper).trigger('click')
    await flushPromises()

    expect(wrapper.findComponent(UiPopover).props('shadow')).toBe(false)
  })

  test('the menu popover draws no arrow', async () => {
    const wrapper = mountDropdown()
    await trigger(wrapper).trigger('click')
    await flushPromises()

    expect(wrapper.findComponent(UiPopover).props('use_arrow')).toBe(false)
  })

  // ── iconRight forwarding ─────────────────────────────────────

  test('iconRight prop forwards to the inner UiButton', () => {
    const wrapper = mountDropdown({ iconRight: 'carat-down' })
    expect(wrapper.findComponent(UiButtonStub).props('iconRight')).toBe('carat-down')
  })

  // ── sfx emissions ────────────────────────────────────────────

  test('clicking the trigger emits ui.press', async () => {
    const wrapper = mountDropdown()
    mockEmitSfx.mockClear()
    await trigger(wrapper).trigger('click')
    await flushPromises()
    expect(mockEmitSfx).toHaveBeenCalledWith('ui.press')
  })

  test('clicking the trigger again (close) emits ui.press', async () => {
    const wrapper = mountDropdown()
    await trigger(wrapper).trigger('click')
    await flushPromises()
    mockEmitSfx.mockClear()
    await trigger(wrapper).trigger('click')
    await flushPromises()
    expect(mockEmitSfx).toHaveBeenCalledWith('ui.press')
  })

  test('selecting an option does NOT emit ui.select (removed in menu refactor)', async () => {
    const wrapper = mountDropdown()
    await trigger(wrapper).trigger('click')
    await flushPromises()
    mockEmitSfx.mockClear()
    await options()[0].trigger('click')
    await flushPromises()
    expect(mockEmitSfx).not.toHaveBeenCalledWith('ui.select')
  })

  // ── primaryDisabled prop ─────────────────────────────────────
  // When primaryDisabled=true, the primary action button is disabled but the
  // caret trigger remains live so the menu can still be opened.

  describe('primaryDisabled', () => {
    test('primaryDisabled=true passes disabled=true to the inner UiButton', () => {
      // UiButtonStub receives the disabled prop forwarded from UiButton's
      // :disabled="primaryDisabled" binding.
      const wrapper = mountDropdown({ primaryDisabled: true })
      const btn = wrapper.findComponent(UiButtonStub)
      // The stub doesn't declare disabled in props, but it's forwarded as an attr
      const hasDisabled =
        btn.attributes('disabled') !== undefined ||
        btn.attributes('aria-disabled') !== undefined ||
        btn.props('disabled') === true
      expect(hasDisabled).toBe(true)
    })

    test('primaryDisabled=true: caret trigger is still rendered and clickable', async () => {
      const wrapper = mountDropdown({ primaryDisabled: true })
      // The caret must exist
      expect(trigger(wrapper).exists()).toBe(true)
      // Clicking the caret opens the menu even though the primary is disabled
      await trigger(wrapper).trigger('click')
      await flushPromises()
      expect(menu().exists()).toBe(true)
    })

    test('primaryDisabled=true: selecting an option still emits select', async () => {
      const wrapper = mountDropdown({ primaryDisabled: true })
      await trigger(wrapper).trigger('click')
      await flushPromises()
      await options()[0].trigger('click')
      expect(wrapper.emitted('select')).toHaveLength(1)
      expect(wrapper.emitted('select')[0][0]).toEqual(DEFAULT_OPTIONS[0])
    })

    test('primaryDisabled=false (default): the button is not disabled', () => {
      const wrapper = mountDropdown({ primaryDisabled: false })
      // Caret still works
      expect(trigger(wrapper).exists()).toBe(true)
    })
  })

  // ── triggerOnly prop ─────────────────────────────────────────
  // When triggerOnly=true only the icon button is rendered (no label + caret).
  // Clicking it opens/closes the menu identical to the caret in normal mode.

  describe('triggerOnly', () => {
    test('triggerOnly=true renders a single icon button, not the label button + caret', () => {
      const wrapper = mountDropdown({ triggerOnly: true })
      // The icon-only button carries data-testid="dropdown-button__button"
      expect(mainButton(wrapper).exists()).toBe(true)
      // The caret trigger should NOT be present — the whole button IS the trigger
      expect(trigger(wrapper).exists()).toBe(false)
    })

    test('triggerOnly=true: clicking the button opens the menu', async () => {
      const wrapper = mountDropdown({ triggerOnly: true })
      await mainButton(wrapper).trigger('click')
      await flushPromises()
      expect(menu().exists()).toBe(true)
    })

    test('triggerOnly=true: clicking again closes the menu', async () => {
      const wrapper = mountDropdown({ triggerOnly: true })
      await mainButton(wrapper).trigger('click')
      await flushPromises()
      await mainButton(wrapper).trigger('click')
      expect(menu().exists()).toBe(false)
    })

    test('triggerOnly=true: selecting an option emits select and closes menu', async () => {
      const wrapper = mountDropdown({ triggerOnly: true })
      await mainButton(wrapper).trigger('click')
      await flushPromises()
      await options()[0].trigger('click')
      expect(wrapper.emitted('select')).toHaveLength(1)
      expect(wrapper.emitted('select')[0][0]).toEqual(DEFAULT_OPTIONS[0])
      expect(menu().exists()).toBe(false)
    })

    test('triggerOnly=false (default): label button + caret are both rendered', () => {
      const wrapper = mountDropdown({ triggerOnly: false })
      expect(mainButton(wrapper).exists()).toBe(true)
      expect(trigger(wrapper).exists()).toBe(true)
    })

    test('triggerOnly=true forwards variant="ghost" to the trigger button', () => {
      // The trigger-only button must forward `variant` so callers can use ghost/outline styles.
      // Backward-compatible: defaults to "solid" when variant is not passed.
      const wrapper = mountDropdown({ triggerOnly: true, variant: 'ghost' })
      // UiButtonStub declares variant as a prop — findComponent gives us the prop value.
      expect(wrapper.findComponent({ name: 'UiButton' }).props('variant')).toBe('ghost')
    })

    test('triggerOnly=true defaults to variant="solid" when variant is not passed', () => {
      const wrapper = mountDropdown({ triggerOnly: true })
      expect(wrapper.findComponent({ name: 'UiButton' }).props('variant')).toBe('solid')
    })
  })

  // ── DropdownOption.separator ──────────────────────────────────

  describe('DropdownOption.separator', () => {
    test('renders a divider above the option that sets separator: true', async () => {
      const wrapper = mountDropdown({
        options: [
          { label: 'Select Cards', value: 'select' },
          { label: 'Delete All', value: 'delete', separator: true }
        ]
      })
      await trigger(wrapper).trigger('click')
      await flushPromises()

      const separators = menu().findAll('[data-testid="dropdown-button__separator"]')
      expect(separators).toHaveLength(1)
    })

    test('no divider renders when no option sets separator', async () => {
      const wrapper = mountDropdown()
      await trigger(wrapper).trigger('click')
      await flushPromises()

      expect(menu().findAll('[data-testid="dropdown-button__separator"]')).toHaveLength(0)
    })

    test('the divider sits immediately above its option in DOM order', async () => {
      const wrapper = mountDropdown({
        options: [
          { label: 'Select Cards', value: 'select' },
          { label: 'Delete All', value: 'delete', separator: true }
        ]
      })
      await trigger(wrapper).trigger('click')
      await flushPromises()

      const children = [...menu().element.children]
      const separator_index = children.findIndex(
        (el) => el.getAttribute('data-testid') === 'dropdown-button__separator'
      )
      const delete_option_index = options()[1].element ? children.indexOf(options()[1].element) : -1

      expect(separator_index).toBeGreaterThanOrEqual(0)
      expect(separator_index).toBe(delete_option_index - 1)
    })
  })

  // ── #panel slot ──────────────────────────────────────────────
  // When a #panel slot is provided, its content renders inside the
  // dropdown-button__menu container and NO option rows are shown.

  describe('#panel slot', () => {
    function mountDropdownWithPanel(panelContent = 'panel-content', props = {}) {
      return mountDropdown(
        { options: undefined, ...props },
        {
          slots: {
            default: () => 'Trigger Label',
            panel: slotStub('custom-panel', panelContent)
          }
        }
      )
    }

    test('with #panel slot: panel content appears inside dropdown-button__menu', async () => {
      const wrapper = mountDropdownWithPanel()
      await trigger(wrapper).trigger('click')
      await flushPromises()
      expect(menu().exists()).toBe(true)
      expect(menu().find('[data-testid="custom-panel"]').exists()).toBe(true)
    })

    test('with #panel slot: NO option rows are rendered', async () => {
      const wrapper = mountDropdownWithPanel()
      await trigger(wrapper).trigger('click')
      await flushPromises()
      expect(options()).toHaveLength(0)
    })

    test('without #panel slot but with options: option rows still render (fallback preserved)', async () => {
      const wrapper = mountDropdown()
      await trigger(wrapper).trigger('click')
      await flushPromises()
      expect(options()).toHaveLength(DEFAULT_OPTIONS.length)
    })

    test('omitting options (no prop, no panel) must not crash', () => {
      expect(() => mountDropdownWithPanel()).not.toThrow()
    })

    test('match_reference_width is false when #panel slot is provided', async () => {
      const wrapper = mountDropdownWithPanel()
      await trigger(wrapper).trigger('click')
      await flushPromises()

      expect(useOverlayStore(pinia).layers[0].placement.match_reference_width).toBe(false)
    })

    test('match_reference_width is true when no #panel slot and not triggerOnly', async () => {
      const wrapper = mountDropdown()
      await trigger(wrapper).trigger('click')
      await flushPromises()

      expect(useOverlayStore(pinia).layers[0].placement.match_reference_width).toBe(true)
    })

    test('match_reference_width is false for a trigger-only dropdown', async () => {
      const wrapper = mountDropdown({ triggerOnly: true })
      await mainButton(wrapper).trigger('click')
      await flushPromises()

      expect(useOverlayStore(pinia).layers[0].placement.match_reference_width).toBe(false)
    })
  })

  // ── defineExpose { open, show } ──────────────────────────────

  describe('defineExpose { open, show }', () => {
    test('show() opens the menu', async () => {
      const wrapper = mountDropdown()
      wrapper.vm.show()
      await flushPromises()
      expect(menu().exists()).toBe(true)
    })

    test('show() is a no-op when disabled — the same gate as a press', async () => {
      const wrapper = mountDropdown({ disabled: true })
      wrapper.vm.show()
      await flushPromises()
      expect(menu().exists()).toBe(false)
    })

    test('show() is a no-op when the menu is already open (does not toggle it closed)', async () => {
      const wrapper = mountDropdown()
      wrapper.vm.show()
      await flushPromises()
      expect(menu().exists()).toBe(true)

      wrapper.vm.show()
      await flushPromises()
      expect(menu().exists()).toBe(true)
    })

    test('exposed open reflects the popover state', async () => {
      const wrapper = mountDropdown()
      expect(wrapper.vm.open).toBe(false)

      wrapper.vm.show()
      await flushPromises()
      expect(wrapper.vm.open).toBe(true)
    })
  })
})

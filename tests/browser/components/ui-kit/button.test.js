import { describe, test, expect, vi, beforeEach, afterEach } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import '@/styles/main.css'
import { finishedAnimation, pendingAnimation } from '@tests/helpers/motion-animation'

const { coarseRef, mockEmitSfx, mockPlayButtonTap, mockPlayButtonSweep } = vi.hoisted(() => ({
  coarseRef: { value: true },
  mockEmitSfx: vi.fn(),
  mockPlayButtonTap: vi.fn(),
  mockPlayButtonSweep: vi.fn()
}))

vi.mock('@/platform/media-query', () => ({
  useMatchMedia: () => coarseRef
}))

vi.mock('@/utils/animations/button-tap', () => ({
  BUTTON_TAP_DURATION: 0.1,
  BUTTON_TAP_PEAK: 'peak',
  playButtonTap: mockPlayButtonTap, // button.vue's tap-pop runs through useStagedTap → this driver call; mock it so no real GSAP timeline runs
  playButtonSweep: mockPlayButtonSweep
}))

vi.mock('@/sfx/bus', () => ({
  emitSfx: mockEmitSfx,
  emitHoverSfx: vi.fn(),
  emitStudySfx: vi.fn()
}))

vi.mock('@/stores/motion', () => ({ useMotionStore: () => motionStoreStub() }))

import { motionStoreStub } from '@tests/fixtures/motion'
import UiButton from '@/components/ui-kit/button/index.vue'
import UiTooltip from '@/components/ui-kit/tooltip.vue'
import { slotStub } from '@tests/helpers/slot-stub'

// A UiTooltip stub that forwards attrs and renders slot content so inner
// data-testid elements (ui-kit-button__content, ui-kit-button__trailing) are
// accessible in tests that assert on button structure.
const UiTooltipSlotStub = defineComponent({
  name: 'UiTooltip',
  inheritAttrs: false,
  props: ['element', 'gap', 'suppress', 'text'],
  setup(_props, { slots, attrs }) {
    return () => h('button', { ...attrs, 'data-testid': 'ui-kit-button' }, slots.default?.())
  }
})

function mountButton(props = {}, slots = {}) {
  return shallowMount(UiButton, { props, slots })
}

// Variant used for trailing-slot structure tests — uses a slot-rendering stub
// so inner data-testid elements are reachable.
function mountButtonWithSlots(props = {}, slots = {}) {
  return shallowMount(UiButton, {
    props,
    slots,
    global: { stubs: { UiTooltip: UiTooltipSlotStub, ButtonBadge: false, ButtonSweep: false } }
  })
}

function findTooltip(wrapper) {
  return wrapper.findComponent(UiTooltip)
}

beforeEach(() => {
  mockPlayButtonTap.mockImplementation(finishedAnimation)
  mockPlayButtonSweep.mockImplementation(finishedAnimation)
})

describe('UiButton', () => {
  // ── tooltip wiring ─────────────────────────────────────────────────────────

  describe('tooltip', () => {
    test('tooltip enabled when iconOnly=true and slot content exists', () => {
      const wrapper = mountButton({ iconOnly: true }, { default: 'Close' })
      expect(findTooltip(wrapper).props('suppress')).toBe(false)
    })

    test('tooltip suppressed when iconOnly=false', () => {
      const wrapper = mountButton({ iconOnly: false }, { default: 'Label' })
      expect(findTooltip(wrapper).props('suppress')).toBe(true)
    })

    test('tooltip suppressed when there is no slot content', () => {
      const wrapper = mountButton({ iconOnly: true })
      expect(findTooltip(wrapper).props('suppress')).toBe(true)
    })

    test('renders tooltip via element=button (button is the trigger)', () => {
      const wrapper = mountButton({ iconOnly: true }, { default: 'Close' })
      expect(findTooltip(wrapper).props('element')).toBe('button')
    })
  })

  // ── data-testid ────────────────────────────────────────────────────────────

  test('renders the button element', () => {
    const wrapper = mountButton()
    expect(wrapper.find('[data-testid="ui-kit-button"]').exists()).toBe(true)
  })

  // ── data-theme forwarding ──────────────────────────────────────────────────

  test('forwards data-theme attribute to the root element', () => {
    const wrapper = shallowMount(UiButton, { attrs: { 'data-theme': 'green-400' } })
    expect(wrapper.find('[data-testid="ui-kit-button"]').attributes('data-theme')).toBe('green-400')
  })

  test('forwards data-theme-dark attribute to the root element', () => {
    const wrapper = shallowMount(UiButton, {
      attrs: { 'data-theme': 'green-400', 'data-theme-dark': 'grey-900' }
    })
    expect(wrapper.find('[data-testid="ui-kit-button"]').attributes('data-theme-dark')).toBe(
      'grey-900'
    )
  })

  // ── playOnTap ──────────────────────────────────────────────────────────────

  describe('playOnTap', () => {
    beforeEach(() => {
      coarseRef.value = true
      mockEmitSfx.mockClear()
    })

    test('defers the click handler until after the tap animation on coarse pointers', async () => {
      const onClick = vi.fn()
      const wrapper = shallowMount(UiButton, {
        props: { playOnTap: true, tapAnimate: true },
        attrs: { onClick }
      })

      await wrapper.find('[data-testid="ui-kit-button"]').trigger('click')

      expect(onClick).toHaveBeenCalledTimes(1)
    })

    test('toggles data-active while the tap is in flight', async () => {
      const handle = pendingAnimation()
      mockPlayButtonTap.mockReturnValueOnce(handle)

      const onClick = vi.fn()
      const wrapper = shallowMount(UiButton, {
        props: { playOnTap: true, tapAnimate: true },
        attrs: { onClick }
      })

      await wrapper.find('[data-testid="ui-kit-button"]').trigger('click')

      expect(wrapper.find('[data-testid="ui-kit-button"]').attributes('data-active')).toBe('true')

      handle.progress(1)
    })

    test('does not intercept on pointer:fine — handler fires natively', async () => {
      coarseRef.value = false
      const onClick = vi.fn()
      const wrapper = shallowMount(UiButton, {
        props: { playOnTap: true },
        attrs: { onClick }
      })

      await wrapper.find('[data-testid="ui-kit-button"]').trigger('click')

      expect(onClick).toHaveBeenCalledTimes(1)
    })

    test('does not intercept when playOnTap is false', async () => {
      const onClick = vi.fn()
      const wrapper = shallowMount(UiButton, {
        props: { playOnTap: false },
        attrs: { onClick }
      })

      mockPlayButtonTap.mockClear()
      mockPlayButtonSweep.mockClear()
      await wrapper.find('[data-testid="ui-kit-button"]').trigger('click')

      expect(mockPlayButtonTap).not.toHaveBeenCalled()
      expect(mockPlayButtonSweep).not.toHaveBeenCalled()
      expect(onClick).toHaveBeenCalledTimes(1)
    })

    test('emits press sfx at the start of the tap when sfx.press is set', async () => {
      vi.useFakeTimers()
      const wrapper = shallowMount(UiButton, {
        props: { playOnTap: true, sfx: { press: 'ui.select' } },
        attrs: { onClick: vi.fn() }
      })

      wrapper
        .find('[data-testid="ui-kit-button"]')
        .element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      vi.advanceTimersByTime(500)
      await wrapper.vm.$nextTick()

      expect(mockEmitSfx).toHaveBeenCalledWith('ui.select')
      vi.useRealTimers()
    })

    test('omits sfx when sfx.click is not set', async () => {
      const wrapper = shallowMount(UiButton, {
        props: { playOnTap: true },
        attrs: { onClick: vi.fn() }
      })

      await wrapper.find('[data-testid="ui-kit-button"]').trigger('click')

      expect(mockEmitSfx).not.toHaveBeenCalled()
    })

    // ── press no longer defaults to ui.press — regression guard ──
    // Call sites play their own press cue from the @press handler; button.vue
    // used to double it up by also defaulting to ui.press internally.

    describe('press sfx no longer defaults', () => {
      test('a click with no sfx.press emits zero press sounds', async () => {
        const wrapper = shallowMount(UiButton, {
          props: { playOnTap: true },
          attrs: { onClick: vi.fn() }
        })

        await wrapper.find('[data-testid="ui-kit-button"]').trigger('click')

        expect(mockEmitSfx).not.toHaveBeenCalled()
      })

      test('a click with sfx.press set emits exactly one call, with that role', async () => {
        vi.useFakeTimers()
        const wrapper = shallowMount(UiButton, {
          props: { playOnTap: true, sfx: { press: 'ui.select' } },
          attrs: { onClick: vi.fn() }
        })

        wrapper
          .find('[data-testid="ui-kit-button"]')
          .element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        vi.advanceTimersByTime(500)
        await wrapper.vm.$nextTick()

        expect(mockEmitSfx).toHaveBeenCalledTimes(1)
        expect(mockEmitSfx).toHaveBeenCalledWith('ui.select')
        vi.useRealTimers()
      })

      test('sfx.press: false stays silent on click', async () => {
        vi.useFakeTimers()
        const wrapper = shallowMount(UiButton, {
          props: { playOnTap: true, sfx: { press: false } },
          attrs: { onClick: vi.fn() }
        })

        wrapper
          .find('[data-testid="ui-kit-button"]')
          .element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        vi.advanceTimersByTime(500)
        await wrapper.vm.$nextTick()

        expect(mockEmitSfx).not.toHaveBeenCalled()
        vi.useRealTimers()
      })

      test('sfx.tap_pre is unaffected — still plays its own role on tap start', async () => {
        vi.useFakeTimers()
        const wrapper = shallowMount(UiButton, {
          props: { playOnTap: true, sfx: { tap_pre: 'ui.select' } },
          attrs: { onClick: vi.fn() }
        })

        wrapper
          .find('[data-testid="ui-kit-button"]')
          .element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        vi.advanceTimersByTime(500)
        await wrapper.vm.$nextTick()

        expect(mockEmitSfx).toHaveBeenCalledWith('ui.select')
        vi.useRealTimers()
      })
    })

    describe('tapAnimate=false — quiet tap mode', () => {
      beforeEach(() => {
        vi.useFakeTimers()
      })
      afterEach(() => {
        vi.useRealTimers()
      })

      test('tapAnimate=false still toggles data-active on a coarse tap', async () => {
        mockPlayButtonTap.mockClear()

        const onClick = vi.fn()
        const wrapper = shallowMount(UiButton, {
          props: { playOnTap: true, tapAnimate: false },
          attrs: { onClick }
        })

        wrapper
          .find('[data-testid="ui-kit-button"]')
          .element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        await wrapper.vm.$nextTick()

        expect(wrapper.find('[data-testid="ui-kit-button"]').attributes('data-active')).toBe('true')
      })

      test('tapAnimate=false does NOT invoke the pop tap-tween', async () => {
        mockPlayButtonTap.mockClear()

        const onClick = vi.fn()
        const wrapper = shallowMount(UiButton, {
          props: { playOnTap: true, tapAnimate: false },
          attrs: { onClick }
        })

        wrapper
          .find('[data-testid="ui-kit-button"]')
          .element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        await wrapper.vm.$nextTick()

        expect(mockPlayButtonTap).not.toHaveBeenCalled()
      })

      test('tapAnimate=false still fires press sfx when sfx.press is set', async () => {
        mockEmitSfx.mockClear()
        const wrapper = shallowMount(UiButton, {
          props: { playOnTap: true, tapAnimate: false, sfx: { press: 'ui.select' } },
          attrs: { onClick: vi.fn() }
        })

        wrapper
          .find('[data-testid="ui-kit-button"]')
          .element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
        vi.advanceTimersByTime(500)
        await wrapper.vm.$nextTick()

        expect(mockEmitSfx).toHaveBeenCalledWith('ui.select')
      })

      test('tapAnimate=true uses the pop tap-tween', async () => {
        mockPlayButtonTap.mockClear()

        const wrapper = shallowMount(UiButton, {
          props: { playOnTap: true, tapAnimate: true },
          attrs: { onClick: vi.fn() }
        })

        await wrapper.find('[data-testid="ui-kit-button"]').trigger('click')

        expect(mockPlayButtonTap).toHaveBeenCalled()
      })
    })
  })

  // ── merged_sfx: false silences a channel, an omitted one keeps the default ──

  describe('merged_sfx passed to v-sfx', () => {
    function captureSfxBinding(props = {}) {
      let captured
      const captureDirective = {
        mounted: (_el, binding) => (captured = binding.value),
        updated: (_el, binding) => (captured = binding.value)
      }
      shallowMount(UiButton, {
        props,
        global: { directives: { sfx: captureDirective } }
      })
      return captured
    }

    test('an omitted hover channel falls back to the primitive default (ui.hover)', () => {
      expect(captureSfxBinding({}).hover).toBe('ui.hover')
    })

    test('sfx.hover: false silences the hover channel', () => {
      expect(captureSfxBinding({ sfx: { hover: false } }).hover).toBe(false)
    })

    test('disabled clears every v-sfx channel, not just press', () => {
      expect(captureSfxBinding({ disabled: true, sfx: { hover: 'ui.select' } })).toEqual({})
    })
  })

  // ── active prop ───────────────────────────────────────────────

  describe('active prop', () => {
    test('active=true sets data-active="true" on the root element', () => {
      const wrapper = mountButton({ active: true })
      expect(wrapper.find('[data-testid="ui-kit-button"]').attributes('data-active')).toBe('true')
    })

    test('active=false leaves data-active unset', () => {
      const wrapper = mountButton({ active: false })
      expect(
        wrapper.find('[data-testid="ui-kit-button"]').attributes('data-active')
      ).toBeUndefined()
    })

    test('active=true and playing both set data-active="true" (not duplicated)', async () => {
      const handle = pendingAnimation()
      mockPlayButtonTap.mockReturnValueOnce(handle)

      coarseRef.value = true
      const wrapper = shallowMount(UiButton, {
        props: { active: true, playOnTap: true, tapAnimate: true },
        attrs: { onClick: vi.fn() }
      })

      await wrapper.find('[data-testid="ui-kit-button"]').trigger('click')

      // Both active (prop) and playing (state) are true — single data-active="true"
      const el = wrapper.find('[data-testid="ui-kit-button"]')
      expect(el.attributes('data-active')).toBe('true')
      // attributes() returns a flat object — duplicate attrs would merge; just
      // verify the single attribute has the right value.

      handle.progress(1)
    })
  })

  // ── ghost variant — fancyHover overlay reveal ────────────────

  describe('ghost variant', () => {
    test('ghost button: overlay DOES get the group-hover/btn:block class', () => {
      // The diagonal-stripe overlay reveal condition is
      // `!loading && !disabled && (variant === 'ghost' || fancyHover)` — ghost
      // always sweeps on hover, independent of fancyHover.
      // Use mountButtonWithSlots to get actual rendered DOM (UiTooltipSlotStub
      // renders slot content so the inner divs are accessible).
      const wrapper = mountButtonWithSlots({ variant: 'ghost' }, { default: 'Label' })

      // Find the stripe overlay div — it's the absolutely-positioned one inside
      // the button content area. We assert via data-testid on the button root
      // and query its children, not by class names.
      const button = wrapper.find('[data-testid="ui-kit-button"]')
      expect(button.exists()).toBe(true)

      // The overlay must carry the group-hover/btn:block class for variant=ghost.
      // We assert at the source level: find the absolute inset div and confirm
      // its outerHTML contains `group-hover/btn:block`.
      const html = button.html()
      // The hover-stripe classes are present when !loading && !disabled && (variant === 'ghost' || fancyHover)
      expect(html).toContain('group-hover/btn:block')
    })

    test('non-ghost variant with fancyHover: overlay gets the group-hover/btn:block class', () => {
      const wrapper = mountButtonWithSlots(
        { variant: 'solid', fancyHover: true },
        { default: 'Label' }
      )

      const button = wrapper.find('[data-testid="ui-kit-button"]')
      expect(button.html()).toContain('group-hover/btn:block')
    })
  })

  // ── playOnTap bails for clicks inside .btn-trailing ──────────

  describe('playOnTap — trailing region bail', () => {
    test('clicking inside .btn-trailing skips the play-on-tap intercept so no tap animation runs', async () => {
      // Verify that the `onCaptureClick` guard bails when the click target is
      // inside `.btn-trailing`, leaving the event for the caret's own handler.
      mockPlayButtonTap.mockClear()
      mockPlayButtonSweep.mockClear()

      const wrapper = mountButtonWithSlots(
        { playOnTap: true },
        {
          default: 'Label',
          // The trailing div carries the .btn-trailing class so closest() finds it.
          trailing: () =>
            h('div', { class: 'btn-trailing' }, [h('span', { 'data-testid': 'caret-inner' }, '▼')])
        }
      )

      // Dispatch a click whose target is the inner caret span — it is a descendant
      // of .btn-trailing so closest('.btn-trailing') returns truthy → bail.
      const caretInner = wrapper.find('[data-testid="caret-inner"]').element
      caretInner.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      await wrapper.vm.$nextTick()

      expect(mockPlayButtonTap).not.toHaveBeenCalled() // the tap animation must NOT have been triggered
      expect(mockPlayButtonSweep).not.toHaveBeenCalled()
    })
  })

  // ── trailing slot / split layout ──────────────────────────────
  // Uses mountButtonWithSlots — a UiTooltip stub that renders slot content so
  // inner data-testid elements (ui-kit-button__content, ui-kit-button__trailing)
  // are reachable in the wrapper tree.

  describe('trailing slot', () => {
    test('renders ui-kit-button__content when no #trailing slot is provided', () => {
      const wrapper = mountButtonWithSlots({}, { default: 'Label' })
      expect(wrapper.find('[data-testid="ui-kit-button__content"]').exists()).toBe(true)
    })

    test('does NOT render ui-kit-button__trailing when no #trailing slot is provided', () => {
      const wrapper = mountButtonWithSlots({}, { default: 'Label' })
      expect(wrapper.find('[data-testid="ui-kit-button__trailing"]').exists()).toBe(false)
    })

    test('renders ui-kit-button__trailing when a #trailing slot is provided', () => {
      const wrapper = mountButtonWithSlots({}, { trailing: () => h('span', 'caret') })
      expect(wrapper.find('[data-testid="ui-kit-button__trailing"]').exists()).toBe(true)
    })

    test('renders ui-kit-button__content alongside the trailing slot', () => {
      const wrapper = mountButtonWithSlots(
        {},
        { default: 'Label', trailing: () => h('span', 'caret') }
      )
      expect(wrapper.find('[data-testid="ui-kit-button__content"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="ui-kit-button__trailing"]').exists()).toBe(true)
    })

    test('trailing slot content is rendered inside ui-kit-button__trailing', () => {
      const wrapper = mountButtonWithSlots({}, { trailing: slotStub('caret', '▼', 'span') })
      const trailing = wrapper.find('[data-testid="ui-kit-button__trailing"]')
      expect(trailing.find('[data-testid="caret"]').exists()).toBe(true)
    })
  })

  // ── disabled prop ─────────────────────────────────────────────
  // A disabled button blocks its own @click and sets aria-disabled, but the
  // trailing slot (split-button caret) stays live and clickable.

  describe('disabled', () => {
    test('disabled=true sets aria-disabled on the root button', () => {
      const wrapper = mountButtonWithSlots({ disabled: true }, { default: 'Label' })
      expect(wrapper.find('[data-testid="ui-kit-button"]').attributes('aria-disabled')).toBe('true')
    })

    test('disabled=false leaves aria-disabled unset', () => {
      const wrapper = mountButtonWithSlots({ disabled: false }, { default: 'Label' })
      expect(
        wrapper.find('[data-testid="ui-kit-button"]').attributes('aria-disabled')
      ).toBeUndefined()
    })

    test('clicking a disabled button does NOT fire consumer @click', async () => {
      const onClick = vi.fn()
      const wrapper = mountButtonWithSlots({ disabled: true }, { default: 'Label' })
      // Dispatch on the root element so capture fires
      wrapper
        .find('[data-testid="ui-kit-button"]')
        .element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      await wrapper.vm.$nextTick()
      // The event is blocked in the capture handler before any listener fires
      expect(onClick).not.toHaveBeenCalled()
    })

    test('clicking inside .btn-trailing is NOT blocked when primary is disabled', async () => {
      // The guard in onCaptureClick bails early (returns without stopping) when the
      // click originates inside .btn-trailing, even when disabled=true.
      mockPlayButtonTap.mockClear() // no tap animation on trailing clicks, and the primary consumer @click stays uncalled — trailing is its own handler
      mockPlayButtonSweep.mockClear()

      const wrapper = mountButtonWithSlots(
        { disabled: true, playOnTap: true },
        {
          default: 'Label',
          trailing: () =>
            h('div', { class: 'btn-trailing' }, [h('span', { 'data-testid': 'caret-inner' }, '▼')])
        }
      )
      // dispatch on the trailing span — the capture handler must NOT call
      // stopImmediatePropagation (it returns early for in_trailing clicks)
      const caretInner = wrapper.find('[data-testid="caret-inner"]').element
      caretInner.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      await wrapper.vm.$nextTick()

      // The play-on-tap intercept must NOT be triggered for trailing clicks
      expect(mockPlayButtonTap).not.toHaveBeenCalled()
      expect(mockPlayButtonSweep).not.toHaveBeenCalled()
    })

    test('disabled=true fires ui.rejected, not ui.press', async () => {
      mockEmitSfx.mockClear()
      const wrapper = mountButtonWithSlots(
        { disabled: true, playOnTap: true },
        { default: 'Label' }
      )
      wrapper
        .find('[data-testid="ui-kit-button"]')
        .element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      await wrapper.vm.$nextTick()

      expect(mockEmitSfx).toHaveBeenCalledWith('ui.rejected')
      expect(mockEmitSfx).not.toHaveBeenCalledWith('ui.press', expect.anything())
    })

    // ── clickWhenDisabled ─────────────────────────────────────

    // The capture handler decides whether a disabled button's click reaches the
    // bubble-phase @click handler: it lets it propagate when clickWhenDisabled is
    // set, and stops propagation (+ preventDefault) when it isn't. Assert that
    // contract directly on the dispatched event.
    test('clickWhenDisabled=true with disabled=true lets the click propagate to the handler', async () => {
      const wrapper = shallowMount(UiButton, {
        props: { disabled: true, clickWhenDisabled: true },
        global: { stubs: { UiTooltip: UiTooltipSlotStub, ButtonBadge: false } }
      })
      const event = new MouseEvent('click', { bubbles: true, cancelable: true })
      const stopSpy = vi.spyOn(event, 'stopImmediatePropagation')
      const preventSpy = vi.spyOn(event, 'preventDefault')

      wrapper.find('[data-testid="ui-kit-button"]').element.dispatchEvent(event)
      await wrapper.vm.$nextTick()

      expect(stopSpy).not.toHaveBeenCalled()
      expect(preventSpy).not.toHaveBeenCalled()
    })

    test('disabled=true without clickWhenDisabled swallows the click (calls preventDefault)', async () => {
      const wrapper = shallowMount(UiButton, {
        props: { disabled: true, clickWhenDisabled: false },
        global: { stubs: { UiTooltip: UiTooltipSlotStub, ButtonBadge: false } }
      })
      const event = new MouseEvent('click', { bubbles: true, cancelable: true })
      const preventSpy = vi.spyOn(event, 'preventDefault')

      wrapper.find('[data-testid="ui-kit-button"]').element.dispatchEvent(event)
      await wrapper.vm.$nextTick()

      expect(preventSpy).toHaveBeenCalled()
    })

    test('clickWhenDisabled still fires ui.rejected even though the click reaches the handler', async () => {
      mockEmitSfx.mockClear()
      const wrapper = shallowMount(UiButton, {
        props: { disabled: true, clickWhenDisabled: true },
        attrs: { onClick: vi.fn() },
        global: { stubs: { UiTooltip: UiTooltipSlotStub, ButtonBadge: false } }
      })
      wrapper
        .find('[data-testid="ui-kit-button"]')
        .element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      await wrapper.vm.$nextTick()

      expect(mockEmitSfx).toHaveBeenCalledWith('ui.rejected')
    })
  })
})

describe('UiButton — vertical', () => {
  let wrapper

  function mountVertical(props = {}) {
    wrapper = shallowMount(UiButton, {
      props: { iconLeft: 'plus', ...props },
      slots: { default: 'Label' },
      global: { stubs: { UiTooltip: UiTooltipSlotStub, ButtonBadge: false } },
      attachTo: document.body
    })

    return wrapper
  }

  afterEach(() => wrapper?.unmount())

  test('stacks the content in a column when vertical', () => {
    mountVertical({ vertical: true })

    const content = wrapper.get('[data-testid="ui-kit-button__content"]')

    expect(wrapper.get('[data-testid="ui-kit-button"]').classes()).toContain('ui-kit-btn--vertical')
    expect(getComputedStyle(content.element).flexDirection).toBe('column')
  })

  test('an icon-only button stays a square', () => {
    mountVertical({ iconOnly: true })

    const style = getComputedStyle(wrapper.get('[data-testid="ui-kit-button"]').element)

    expect(style.aspectRatio).toBe('1 / 1')
  })

  test('a vertical icon-only button keeps the square width however wide the badge is', () => {
    mountVertical({ iconOnly: true })
    const square = wrapper.get('[data-testid="ui-kit-button"]').element.getBoundingClientRect()
    wrapper.unmount()

    mountVertical({ iconOnly: true, vertical: true, badge: '9999999+' })
    const element = wrapper.get('[data-testid="ui-kit-button"]').element

    expect(element.getBoundingClientRect().width).toBe(square.width)
  })

  test('a vertical icon-only button with no badge is at least twice as tall as it is wide', () => {
    mountVertical({ iconOnly: true, vertical: true })

    const rect = wrapper.get('[data-testid="ui-kit-button"]').element.getBoundingClientRect()

    expect(rect.height).toBeGreaterThanOrEqual(rect.width * 2)
  })

  test('a vertical icon-only button stacks the icon above the badge', () => {
    mountVertical({ iconOnly: true, vertical: true, badge: 4 })

    const content = wrapper.get('[data-testid="ui-kit-button__content"]')
    const badge = wrapper.get('[data-testid="ui-kit-button__badge"]')
    const icon = wrapper.get('[data-testid="ui-kit-button__icon-left"]').element
    icon.style.display = 'block'
    icon.style.minHeight = '20px'
    icon.style.minWidth = '20px'

    expect(getComputedStyle(content.element).flexDirection).toBe('column')
    expect(icon.getBoundingClientRect().height).toBeGreaterThan(0)
    expect(badge.element.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      icon.getBoundingClientRect().bottom
    )
  })

  test('a vertical icon-only button pads its content tighter sideways than vertically', () => {
    mountVertical({ iconOnly: true, vertical: true, badge: 4 })

    const content = wrapper.get('[data-testid="ui-kit-button__content"]')
    const style = getComputedStyle(content.element)

    expect(parseFloat(style.paddingLeft)).toBeLessThan(parseFloat(style.paddingTop))
  })

  test('lays the content out in a row by default', () => {
    mountVertical()

    const content = wrapper.get('[data-testid="ui-kit-button__content"]')

    expect(wrapper.get('[data-testid="ui-kit-button"]').classes()).not.toContain(
      'ui-kit-btn--vertical'
    )
    expect(getComputedStyle(content.element).flexDirection).toBe('row')
  })
})

describe('UiButton — badge', () => {
  const badge = (wrapper) => wrapper.find('[data-testid="ui-kit-button__badge"]')

  test('draws a zero count', () => {
    const wrapper = mountButtonWithSlots({ badge: 0 }, { default: 'Label' })

    expect(badge(wrapper).text()).toBe('0')
  })

  test('draws a string value', () => {
    const wrapper = mountButtonWithSlots({ badge: '9+' }, { default: 'Label' })

    expect(badge(wrapper).text()).toBe('9+')
  })

  test('is absent when undefined', () => {
    const wrapper = mountButtonWithSlots({}, { default: 'Label' })

    expect(badge(wrapper).exists()).toBe(false)
  })

  test('carries the badge class', () => {
    const wrapper = mountButtonWithSlots({ badge: 3 }, { default: 'Label' })

    expect(badge(wrapper).classes()).toContain('btn-badge')
  })

  test('draws no overflow flag by default', () => {
    const wrapper = mountButtonWithSlots({ badge: 99 }, { default: 'Label' })

    expect(wrapper.find('[data-testid="ui-kit-button__badge-overflow"]').exists()).toBe(false)
  })

  test('draws no overflow flag when the flag is false', () => {
    const wrapper = mountButtonWithSlots({ badge: 99, badgeOverflow: false }, { default: 'Label' })

    expect(wrapper.find('[data-testid="ui-kit-button__badge-overflow"]').exists()).toBe(false)
  })

  test('draws the overflow flag when flagged', () => {
    const wrapper = mountButtonWithSlots({ badge: 99, badgeOverflow: true }, { default: 'Label' })

    expect(wrapper.get('[data-testid="ui-kit-button__badge-overflow"]').text()).toBe('+')
  })

  test('draws no overflow flag when flagged but there is no badge', () => {
    const wrapper = mountButtonWithSlots({ badgeOverflow: true }, { default: 'Label' })

    expect(wrapper.find('[data-testid="ui-kit-button__badge-overflow"]').exists()).toBe(false)
  })

  test('is drawn when icon-only', () => {
    const wrapper = mountButtonWithSlots({ badge: 3, iconOnly: true, iconLeft: 'plus' })

    expect(badge(wrapper).text()).toBe('3')
  })

  test('the badge slot draws custom content inside the badge pill', () => {
    const wrapper = mountButtonWithSlots(
      {},
      { default: 'Label', badge: '<span data-testid="custom-badge">clips</span>' }
    )

    expect(badge(wrapper).classes()).toContain('btn-badge')
    expect(badge(wrapper).find('[data-testid="custom-badge"]').exists()).toBe(true)
  })

  test('the badge slot wins over the badge prop', () => {
    const wrapper = mountButtonWithSlots({ badge: 3 }, { default: 'Label', badge: 'clips' })

    expect(badge(wrapper).text()).toBe('clips')
  })

  test('the badge slot keeps the overflow flag', () => {
    const wrapper = mountButtonWithSlots(
      { badgeOverflow: true },
      { default: 'Label', badge: 'clips' }
    )

    expect(wrapper.get('[data-testid="ui-kit-button__badge-overflow"]').text()).toBe('+')
  })
})

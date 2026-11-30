import '@/styles/main.css'

import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

// Captures the `active` getter dialog-card claims the status bar text with.
vi.mock('@/composables/ui/theme-status-bar-text', () => ({ useThemeStatusBarText: vi.fn() }))

const UiButtonStub = defineComponent({
  name: 'UiButton',
  inheritAttrs: false,
  props: {
    iconLeft: String,
    iconOnly: Boolean,
    roundedFull: Boolean,
    sfx: Object,
    neutral: Boolean
  },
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

import DialogCard from '@/components/layout-kit/dialog-card/index.vue'
import DialogCardHeader from '@/components/layout-kit/dialog-card/dialog-card-header.vue'
import DialogCardToolbar from '@/components/layout-kit/dialog-card/dialog-card-toolbar.vue'
import { useDialogCardViewport } from '@/components/layout-kit/dialog-card/dialog-card-viewport'
import { useThemeStatusBarText } from '@/composables/ui/theme-status-bar-text'
import { makeOverlayContext, OVERLAY_CONTEXT_KEY } from '@tests/fixtures/overlay'

const placement = ref('center')

const ViewportProbe = defineComponent({
  setup() {
    const viewport = useDialogCardViewport()
    return () => h('div', { 'data-testid': 'viewport-probe' }, viewport.value)
  }
})

// ── Helpers ───────────────────────────────────────────────────────────────────

function mountCard(props = {}, slots = {}, { dismiss, attach = false } = {}) {
  return mount(DialogCard, {
    props,
    slots,
    ...(attach ? { attachTo: document.body } : {}),
    global: {
      stubs: { UiButton: UiButtonStub },
      provide: {
        [OVERLAY_CONTEXT_KEY]: makeOverlayContext({ placement, ...(dismiss ? { dismiss } : {}) })
      }
    }
  })
}

// Wraps DialogCard in a parent that itself carries a data-station, so tests
// can assert the card's own station stays constant regardless of the
// surface it opened over.
function mountCardInsideStation(ambient_station, props = {}) {
  const Parent = defineComponent({
    setup() {
      return () => h('div', { 'data-station': ambient_station }, h(DialogCard, props))
    }
  })
  // `mount`, not `shallowMount` — DialogCard is Parent's direct child, and
  // shallowMount auto-stubs direct children, which would stub out the very
  // component under test.
  return mount(Parent, {
    global: {
      stubs: { UiButton: UiButtonStub },
      provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext() }
    }
  })
}

beforeEach(() => {
  placement.value = 'center'
  vi.mocked(useThemeStatusBarText).mockClear()
})

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('DialogCard', () => {
  describe('viewport', () => {
    test('descendants read "mobile" when the layer resolved to a sheet', () => {
      placement.value = 'sheet'
      const wrapper = mountCard({}, { default: () => h(ViewportProbe) })
      expect(wrapper.find('[data-testid="viewport-probe"]').text()).toBe('mobile')
    })

    test.each(['center', 'anchored'])('descendants read "desktop" for a %s placement', (value) => {
      placement.value = value
      const wrapper = mountCard({}, { default: () => h(ViewportProbe) })
      expect(wrapper.find('[data-testid="viewport-probe"]').text()).toBe('desktop')
    })

    test('the viewport follows the placement when the layer flips at the sheet point', async () => {
      const wrapper = mountCard({}, { default: () => h(ViewportProbe) })
      expect(wrapper.find('[data-testid="viewport-probe"]').text()).toBe('desktop')

      placement.value = 'sheet'
      await nextTick()

      expect(wrapper.find('[data-testid="viewport-probe"]').text()).toBe('mobile')
    })
  })

  describe('chrome rows', () => {
    test('a plain child defaults to the body row', () => {
      const wrapper = mountCard(
        {},
        { default: () => h('div', { 'data-testid': 'plain-child' }) },
        { attach: true }
      )

      expect(
        getComputedStyle(wrapper.find('[data-testid="plain-child"]').element).gridRowStart
      ).toBe('2')
      wrapper.unmount()
    })

    test('the header sits above the body and the toolbar below it', () => {
      const wrapper = mountCard(
        {},
        {
          default: () => [
            h(DialogCardHeader, { title: 'x' }),
            h('div', { 'data-testid': 'plain-child' }),
            h(DialogCardToolbar)
          ]
        },
        { attach: true }
      )
      const row = (testid) =>
        getComputedStyle(wrapper.find(`[data-testid="${testid}"]`).element).gridRowStart

      expect(row('dialog-card-header')).toBe('1')
      expect(row('plain-child')).toBe('2')
      expect(row('dialog-card__toolbar')).toBe('3')
      wrapper.unmount()
    })

    test('a floating child stacks above the body', () => {
      const wrapper = mountCard(
        {},
        { default: () => h('div', { 'data-testid': 'floating-child', 'data-floating': '' }) },
        { attach: true }
      )

      expect(getComputedStyle(wrapper.find('[data-testid="floating-child"]').element).zIndex).toBe(
        '10'
      )
      wrapper.unmount()
    })

    test('the body keeps its bottom padding when there is no toolbar', () => {
      const wrapper = mountCard({}, {}, { attach: true })

      expect(
        getComputedStyle(
          wrapper.find('[data-testid="dialog-card__content"]').element
        ).getPropertyValue('--dialog-body-pb')
      ).toBe('')
      wrapper.unmount()
    })

    test('a toolbar drops the body bottom padding', () => {
      const wrapper = mountCard({}, { default: () => h(DialogCardToolbar) }, { attach: true })

      expect(
        getComputedStyle(
          wrapper.find('[data-testid="dialog-card__content"]').element
        ).getPropertyValue('--dialog-body-pb')
      ).toBe('0px')
      wrapper.unmount()
    })

    test('the bottom padding returns when a v-if toolbar toggles away', async () => {
      const show_toolbar = ref(true)
      const wrapper = mountCard(
        {},
        { default: () => (show_toolbar.value ? h(DialogCardToolbar) : null) },
        { attach: true }
      )
      const content = wrapper.find('[data-testid="dialog-card__content"]').element
      expect(getComputedStyle(content).getPropertyValue('--dialog-body-pb')).toBe('0px')

      show_toolbar.value = false
      await nextTick()

      expect(getComputedStyle(content).getPropertyValue('--dialog-body-pb')).toBe('')
      wrapper.unmount()
    })
  })

  describe('dismiss', () => {
    test('a click on the card itself does not dismiss it', async () => {
      const dismiss = vi.fn()
      const wrapper = mountCard({}, {}, { dismiss })
      await wrapper.find('[data-testid="dialog-card"]').trigger('click')
      expect(dismiss).not.toHaveBeenCalled()
    })
  })

  // ── station ──────────────────────────────────────────────────
  // A dialog card stamps a constant station — it never varies with whatever
  // surface it happens to be mounted inside.

  describe('station', () => {
    test('stamps the constant data-station="window" with no ambient surface', () => {
      const wrapper = mountCard()
      expect(wrapper.find('[data-testid="dialog-card"]').attributes('data-station')).toBe('window')
    })

    test('data-station="window" does not vary with a surrounding station', () => {
      const wrapper = mountCardInsideStation('panel')
      expect(wrapper.find('[data-testid="dialog-card"]').attributes('data-station')).toBe('window')
    })
  })

  describe('size', () => {
    test('defaults to "md" — applies w-150 h-160 and a 32.5rem content max width', () => {
      const wrapper = mountCard()
      const classes = wrapper.find('[data-testid="dialog-card"]').classes()

      expect(classes).toContain('w-150')
      expect(classes).toContain('h-160')
      expect(wrapper.find('[data-testid="dialog-card__content"]').attributes('style')).toContain(
        '--content-grid-max-width: 32.5rem'
      )
    })

    test('size="sm" applies w-140 h-110 and a 25rem content max width', () => {
      const wrapper = mountCard({ size: 'sm' })
      const classes = wrapper.find('[data-testid="dialog-card"]').classes()

      expect(classes).toContain('w-140')
      expect(classes).toContain('h-110')
      expect(wrapper.find('[data-testid="dialog-card__content"]').attributes('style')).toContain(
        '--content-grid-max-width: 25rem'
      )
    })

    test('size="lg" applies w-160 h-170 and a 37rem content max width', () => {
      const wrapper = mountCard({ size: 'lg' })
      const classes = wrapper.find('[data-testid="dialog-card"]').classes()

      expect(classes).toContain('w-160')
      expect(classes).toContain('h-170')
      expect(wrapper.find('[data-testid="dialog-card__content"]').attributes('style')).toContain(
        '--content-grid-max-width: 37rem'
      )
    })

    test('size="xl" applies w-220 h-160 and a 56rem content max width', () => {
      const wrapper = mountCard({ size: 'xl' })
      const classes = wrapper.find('[data-testid="dialog-card"]').classes()

      expect(classes).toContain('w-220')
      expect(classes).toContain('h-160')
      expect(wrapper.find('[data-testid="dialog-card__content"]').attributes('style')).toContain(
        '--content-grid-max-width: 56rem'
      )
    })
  })

  describe('palette', () => {
    test('without a palette the card stays on the neutral surface', () => {
      const wrapper = mountCard()
      const card = wrapper.find('[data-testid="dialog-card"]')

      expect(card.attributes('data-palette')).toBeUndefined()
      expect(card.classes()).toContain('bg-surface')
    })

    test('a caller data-palette paints the accent surface', () => {
      const wrapper = mountCard({ 'data-palette': 'green' }, {}, { attach: true })
      const card = wrapper.find('[data-testid="dialog-card"]')
      const probe = document.createElement('div')
      probe.className = 'bg-(--color-accent)'
      card.element.appendChild(probe)

      expect(card.attributes('data-palette')).toBe('green')
      expect(getComputedStyle(card.element).backgroundColor).toBe(
        getComputedStyle(probe).backgroundColor
      )
      wrapper.unmount()
    })

    test('a palette keeps the card on the window station', () => {
      const wrapper = mountCard({ 'data-palette': 'green' })

      expect(wrapper.find('[data-testid="dialog-card"]').attributes('data-station')).toBe('window')
    })

    test('a palette sets the header title on the on-accent ink', () => {
      const wrapper = mountCard(
        { 'data-palette': 'green' },
        { default: () => h(DialogCardHeader, { title: 'x' }) },
        { attach: true }
      )
      const card = wrapper.find('[data-testid="dialog-card"]').element
      const probe = document.createElement('div')
      probe.className = 'text-(--color-on-accent)'
      card.appendChild(probe)

      expect(
        getComputedStyle(wrapper.find('[data-testid="dialog-card-header__title"]').element).color
      ).toBe(getComputedStyle(probe).color)
      wrapper.unmount()
    })

    test('without a palette the header title stays on the station ink', () => {
      const wrapper = mountCard(
        {},
        { default: () => h(DialogCardHeader, { title: 'x' }) },
        { attach: true }
      )
      const card = wrapper.find('[data-testid="dialog-card"]').element
      const probe = document.createElement('div')
      probe.className = 'text-ink'
      card.appendChild(probe)

      expect(
        getComputedStyle(wrapper.find('[data-testid="dialog-card-header__title"]').element).color
      ).toBe(getComputedStyle(probe).color)
      wrapper.unmount()
    })

    test('a caller bgx pattern on a palette card fills with the accent pattern role', () => {
      const wrapper = mountCard(
        { 'data-palette': 'green', class: 'bgx-dot-grid' },
        {},
        { attach: true }
      )
      const card = wrapper.find('[data-testid="dialog-card"]').element
      const probe = document.createElement('div')
      probe.className = 'bg-(--color-accent-pattern)'
      card.appendChild(probe)

      expect(getComputedStyle(card, '::before').backgroundColor).toBe(
        getComputedStyle(probe).backgroundColor
      )
      wrapper.unmount()
    })
  })

  // ── content_breakout_max_width per size ────────────────────────

  describe('content_breakout_max_width', () => {
    test('size="sm" defaults --content-grid-breakout-max-width to 35rem', () => {
      const wrapper = mountCard({ size: 'sm' })
      expect(wrapper.find('[data-testid="dialog-card__content"]').attributes('style')).toContain(
        '--content-grid-breakout-max-width: 35rem'
      )
    })

    test('size="md" (default) sets --content-grid-breakout-max-width to 37.5rem', () => {
      const wrapper = mountCard()
      expect(wrapper.find('[data-testid="dialog-card__content"]').attributes('style')).toContain(
        '--content-grid-breakout-max-width: 37.5rem'
      )
    })

    test('size="lg" sets --content-grid-breakout-max-width to 40rem', () => {
      const wrapper = mountCard({ size: 'lg' })
      expect(wrapper.find('[data-testid="dialog-card__content"]').attributes('style')).toContain(
        '--content-grid-breakout-max-width: 40rem'
      )
    })

    test('size="xl" sets --content-grid-breakout-max-width to 58rem', () => {
      const wrapper = mountCard({ size: 'xl' })
      expect(wrapper.find('[data-testid="dialog-card__content"]').attributes('style')).toContain(
        '--content-grid-breakout-max-width: 58rem'
      )
    })
  })

  // ── mobile classes defeat caller desktop sizing classes ───────

  describe('mobile sizing wins over caller desktop classes', () => {
    test('applies h-full! w-full! rounded-none! on mobile even with a caller class also present', () => {
      placement.value = 'sheet'
      const wrapper = mountCard({ class: 'w-150 h-160' })
      const classes = wrapper.find('[data-testid="dialog-card"]').classes()

      expect(classes).toContain('h-full!')
      expect(classes).toContain('w-full!')
      expect(classes).toContain('rounded-none!')
      expect(classes).toContain('w-150')
      expect(classes).toContain('h-160')
    })

    test('applies rounded-8 (not the mobile classes) on desktop', () => {
      placement.value = 'center'
      const wrapper = mountCard({ class: 'w-150 h-160' })
      const classes = wrapper.find('[data-testid="dialog-card"]').classes()

      expect(classes).toContain('rounded-8')
      expect(classes).not.toContain('h-full!')
      expect(classes).not.toContain('w-full!')
      expect(classes).not.toContain('rounded-none!')
    })
  })

  // ── status bar text ──────────────────────────────────────────
  // Full-screen on mobile, the card's own surface sits behind the status bar.

  describe('status bar text', () => {
    test('claims theme-based status bar text while full-screen on mobile', () => {
      placement.value = 'sheet'
      mountCard()
      const [active] = vi.mocked(useThemeStatusBarText).mock.calls[0]

      expect(active()).toBe(true)
    })

    test('leaves the status bar text to the screen underneath on desktop', () => {
      placement.value = 'center'
      mountCard()
      const [active] = vi.mocked(useThemeStatusBarText).mock.calls[0]

      expect(active()).toBe(false)
    })
  })

  describe('bottom padding on mobile', () => {
    test('the content grid pads what is left of the safe-area inset after the keyboard', () => {
      placement.value = 'sheet'
      const wrapper = mountCard()

      expect(wrapper.find('[data-testid="dialog-card__content"]').classes()).toContain(
        'pb-[max(0px,calc(env(safe-area-inset-bottom)-var(--keyboard-height,0px)))]'
      )
    })

    test('the content grid pads nothing extra on desktop', () => {
      const wrapper = mountCard()

      expect(wrapper.find('[data-testid="dialog-card__content"]').classes()).not.toContain(
        'pb-[max(0px,calc(env(safe-area-inset-bottom)-var(--keyboard-height,0px)))]'
      )
    })
  })

  describe('caller attrs land on the card root', () => {
    test('a caller class styles the dialog-card element', () => {
      const wrapper = mountCard({ class: 'bgx-dot-grid bgx-size-15' }, {}, { attach: true })

      const card_style = getComputedStyle(wrapper.find('[data-testid="dialog-card"]').element)
      expect(card_style.getPropertyValue('--bgx-image')).not.toBe('')
      expect(card_style.getPropertyValue('--bgx-size')).not.toBe('')

      wrapper.unmount()
    })

    test('a caller data-testid replaces the card testid on the root', () => {
      const wrapper = mountCard({ 'data-testid': 'checkout' })

      expect(wrapper.find('[data-testid="checkout"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="dialog-card"]').exists()).toBe(false)
    })
  })

  describe('mobile viewport', () => {
    test('content grid padding is 0px on mobile', () => {
      placement.value = 'sheet'
      const mobile = mountCard()

      expect(mobile.find('[data-testid="dialog-card__content"]').attributes('style')).toContain(
        '--content-grid-padding: 0px'
      )
    })

    test('content grid padding is the dialog padding on desktop', () => {
      placement.value = 'center'
      const desktop = mountCard()

      expect(desktop.find('[data-testid="dialog-card__content"]').attributes('style')).toContain(
        '--content-grid-padding: var(--dialog-px)'
      )
    })
  })

  // ── --content-grid-padding regression ──────────────────────────
  // The `content-grid-px-(--dialog-px)` Tailwind utility never generated a CSS
  // rule for a bare custom-property reference, so padding silently stayed 0.
  // The fix sets --content-grid-padding directly via inline style instead.

  describe('--content-grid-padding', () => {
    test('sets --content-grid-padding to var(--dialog-px) via inline style', () => {
      const wrapper = mountCard()
      expect(wrapper.find('[data-testid="dialog-card__content"]').attributes('style')).toContain(
        '--content-grid-padding: var(--dialog-px)'
      )
    })
  })

  // ── --content-grid-max-width holds on mobile ───────────────────
  // The content column keeps its configured max width on mobile instead of
  // collapsing to 100% — the content-grid CSS's own
  // `min(100% - padding*2, max-width)` clamp already keeps narrow viewports
  // from being over-constrained, so the component just hands down a fixed
  // width unconditionally.

  describe('--content-grid-max-width holds on mobile', () => {
    test('resolves to the size default on mobile, not 100%', () => {
      placement.value = 'sheet'
      const wrapper = mountCard({ size: 'lg' })
      const style = wrapper.find('[data-testid="dialog-card__content"]').attributes('style')

      expect(style).toContain('--content-grid-max-width: 37rem')
      expect(style).not.toContain('--content-grid-max-width: 100%')
    })

    test('resolves to the same size default on desktop as on mobile', () => {
      placement.value = 'center'
      const wrapper = mountCard({ size: 'lg' })
      expect(wrapper.find('[data-testid="dialog-card__content"]').attributes('style')).toContain(
        '--content-grid-max-width: 37rem'
      )
    })

    test.each([
      ['sm', '25rem'],
      ['md', '32.5rem'],
      ['lg', '37rem']
    ])(
      'size="%s" hands down the fixed width %s, not a percentage, on mobile',
      (size, expected_width) => {
        placement.value = 'sheet'
        const wrapper = mountCard({ size })
        const style = wrapper.find('[data-testid="dialog-card__content"]').attributes('style')

        expect(style).toContain(`--content-grid-max-width: ${expected_width}`)
        expect(style).not.toMatch(/--content-grid-max-width:\s*\d+%/)
      }
    )
  })

  // ── --content-grid-breakout-max-width is unaffected by viewport

  describe('--content-grid-breakout-max-width unaffected by viewport', () => {
    test('resolves to the same value on mobile and desktop for a given size', () => {
      placement.value = 'sheet'
      const mobile = mountCard({ size: 'lg' })
      const mobile_style = mobile.find('[data-testid="dialog-card__content"]').attributes('style')

      placement.value = 'center'
      const desktop = mountCard({ size: 'lg' })
      const desktop_style = desktop.find('[data-testid="dialog-card__content"]').attributes('style')

      expect(mobile_style).toContain('--content-grid-breakout-max-width: 40rem')
      expect(desktop_style).toContain('--content-grid-breakout-max-width: 40rem')
    })
  })

  // ── mobile-variant trigger unchanged ───────────────────────────
  // The fix only dropped the mobile branch on --content-grid-max-width — the
  // viewport computation itself, and everything else that keys off it (the
  // exposed `viewport`, the mobile sizing classes), still work the same way.

  describe('mobile-variant trigger unchanged', () => {
    test('mobile sizing classes (h-full!/w-full!/rounded-none!) still key off the same viewport', () => {
      placement.value = 'sheet'
      const wrapper = mountCard()
      const classes = wrapper.find('[data-testid="dialog-card"]').classes()

      expect(classes).toContain('h-full!')
      expect(classes).toContain('w-full!')
      expect(classes).toContain('rounded-none!')
    })
  })
})

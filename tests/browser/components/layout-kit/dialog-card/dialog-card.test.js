import '@/styles/main.css'

import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { defineComponent, h, nextTick, ref } from 'vue'

// ── Hoisted mocks ─────────────────────────────────────────────────────────────

// Captures the `active` getter dialog-card claims the status bar text with.
vi.mock('@/composables/ui/theme-status-bar-text', () => ({ useThemeStatusBarText: vi.fn() }))

const dock_lane = vi.hoisted(() => ({ value: null }))

vi.mock('@/layout-context', async (importOriginal) => ({
  ...(await importOriginal()),
  useDockLane: () => dock_lane
}))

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

import DialogCardComponent from '@/components/layout-kit/dialog-card/index.vue'
import DialogCardHeader from '@/components/layout-kit/dialog-card/dialog-card-header.vue'
import DialogCardToolbar from '@/components/layout-kit/dialog-card/dialog-card-toolbar.vue'
import { useDialogCardViewport } from '@/components/layout-kit/dialog-card/dialog-card-viewport'
import { useThemeStatusBarText } from '@/composables/ui/theme-status-bar-text'
import { dialogCardPlacement } from '@/overlay/placement/dialog-card'
import { makeOverlayContext, OVERLAY_CONTEXT_KEY } from '@tests/fixtures/overlay'
import { DialogCard } from '@tests/support/components/layout-kit/dialog-card/dialog-card'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

const placement = ref('center')

const ViewportProbe = defineComponent({
  setup() {
    const viewport = useDialogCardViewport()
    return () => h('div', { 'data-testid': 'viewport-probe' }, viewport.value)
  }
})

// ── Helpers ───────────────────────────────────────────────────────────────────

function mountCard(props = {}, slots = {}, { dismiss, attach = false, size } = {}) {
  return DialogCard.mount({
    props,
    slots,
    ...(attach ? { attachTo: document.body } : {}),
    global: {
      stubs: { UiButton: UiButtonStub },
      provide: {
        [OVERLAY_CONTEXT_KEY]: makeOverlayContext({
          placement,
          ...(size ? { placement_option: ref(dialogCardPlacement(size)) } : {}),
          ...(dismiss ? { dismiss } : {})
        })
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
      return () => h('div', { 'data-station': ambient_station }, h(DialogCardComponent, props))
    }
  })
  // `mount`, not `shallowMount` — DialogCard is Parent's direct child, and
  // shallowMount auto-stubs direct children, which would stub out the very
  // component under test.
  return DialogCard.mount_within(Parent, {
    global: {
      stubs: { UiButton: UiButtonStub },
      provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext() }
    }
  })
}

beforeEach(() => {
  placement.value = 'center'
  dock_lane.value = null
  vi.mocked(useThemeStatusBarText).mockClear()
})

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('DialogCard', () => {
  describe('viewport', () => {
    test('descendants read "mobile" when the layer resolved to a sheet', () => {
      placement.value = 'sheet'
      const wrapper = mountCard({}, { default: () => h(ViewportProbe) })
      expect(SlotProbe.in(wrapper, 'viewport-probe').root.text()).toBe('mobile')
    })

    test.each(['center', 'anchored'])('descendants read "desktop" for a %s placement', (value) => {
      placement.value = value
      const wrapper = mountCard({}, { default: () => h(ViewportProbe) })
      expect(SlotProbe.in(wrapper, 'viewport-probe').root.text()).toBe('desktop')
    })

    test('the viewport follows the placement when the layer flips at the sheet point', async () => {
      const wrapper = mountCard({}, { default: () => h(ViewportProbe) })
      expect(SlotProbe.in(wrapper, 'viewport-probe').root.text()).toBe('desktop')

      placement.value = 'sheet'
      await nextTick()

      expect(SlotProbe.in(wrapper, 'viewport-probe').root.text()).toBe('mobile')
    })
  })

  describe('chrome rows', () => {
    test('a plain child defaults to the body row', () => {
      const wrapper = mountCard(
        {},
        { default: () => h('div', { 'data-testid': 'plain-child' }) },
        { attach: true }
      )

      expect(getComputedStyle(SlotProbe.in(wrapper, 'plain-child').root.element).gridRowStart).toBe(
        '2'
      )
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
      const row = (el) => getComputedStyle(el.element).gridRowStart

      expect(row(wrapper.header.root)).toBe('1')
      expect(row(SlotProbe.in(wrapper, 'plain-child').root)).toBe('2')
      expect(row(wrapper.toolbar)).toBe('3')
      wrapper.unmount()
    })

    test('a floating child stacks above the body', () => {
      const wrapper = mountCard(
        {},
        { default: () => h('div', { 'data-testid': 'floating-child', 'data-floating': '' }) },
        { attach: true }
      )

      expect(getComputedStyle(SlotProbe.in(wrapper, 'floating-child').root.element).zIndex).toBe(
        '10'
      )
      wrapper.unmount()
    })

    test('the body keeps its bottom padding when there is no toolbar', () => {
      const wrapper = mountCard({}, {}, { attach: true })

      expect(getComputedStyle(wrapper.content.element).getPropertyValue('--dialog-body-pb')).toBe(
        ''
      )
      wrapper.unmount()
    })

    test('a toolbar drops the body bottom padding', () => {
      const wrapper = mountCard({}, { default: () => h(DialogCardToolbar) }, { attach: true })

      expect(getComputedStyle(wrapper.content.element).getPropertyValue('--dialog-body-pb')).toBe(
        '0px'
      )
      wrapper.unmount()
    })

    test('the bottom padding returns when a v-if toolbar toggles away', async () => {
      const show_toolbar = ref(true)
      const wrapper = mountCard(
        {},
        { default: () => (show_toolbar.value ? h(DialogCardToolbar) : null) },
        { attach: true }
      )
      const content = wrapper.content.element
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
      await wrapper.root.trigger('click')
      expect(dismiss).not.toHaveBeenCalled()
    })
  })

  // ── station ──────────────────────────────────────────────────
  // A dialog card stamps a constant station — it never varies with whatever
  // surface it happens to be mounted inside.

  describe('station', () => {
    test('stamps the constant data-station="window" with no ambient surface', () => {
      const wrapper = mountCard()
      expect(wrapper.root.attributes('data-station')).toBe('window')
    })

    test('data-station="window" does not vary with a surrounding station', () => {
      const wrapper = mountCardInsideStation('panel')
      expect(wrapper.root.attributes('data-station')).toBe('window')
    })
  })

  describe('size', () => {
    test('no dialog-card size on the layer → md: applies w-150 h-160 and a 32.5rem content max width', () => {
      const wrapper = mountCard()
      const classes = wrapper.root.classes()

      expect(classes).toContain('w-150')
      expect(classes).toContain('h-160')
      expect(wrapper.content.attributes('style')).toContain('--content-grid-max-width: 32.5rem')
    })

    test.each([
      ['sm', 'w-140', 'h-110', '25rem'],
      ['md', 'w-150', 'h-160', '32.5rem'],
      ['lg', 'w-160', 'h-170', '37rem'],
      ['xl', 'w-220', 'h-160', '56rem']
    ])(
      'an %s dialog-card placement applies %s %s and a %s content max width',
      (size, width_class, height_class, max_width) => {
        const wrapper = mountCard({}, {}, { size })
        const classes = wrapper.root.classes()

        expect(classes).toContain(width_class)
        expect(classes).toContain(height_class)
        expect(wrapper.content.attributes('style')).toContain(
          `--content-grid-max-width: ${max_width}`
        )
      }
    )
  })

  describe('palette', () => {
    test('without a palette the card stays on the neutral surface', () => {
      const wrapper = mountCard()
      const card = wrapper.root

      expect(card.attributes('data-palette')).toBeUndefined()
      expect(card.classes()).toContain('bg-surface')
    })

    test('a caller data-palette paints the accent surface', () => {
      const wrapper = mountCard({ 'data-palette': 'green' }, {}, { attach: true })
      const card = wrapper.root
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

      expect(wrapper.root.attributes('data-station')).toBe('window')
    })

    test('a palette sets the header title on the on-accent ink', () => {
      const wrapper = mountCard(
        { 'data-palette': 'green' },
        { default: () => h(DialogCardHeader, { title: 'x' }) },
        { attach: true }
      )
      const card = wrapper.root.element
      const probe = document.createElement('div')
      probe.className = 'text-(--color-on-accent)'
      card.appendChild(probe)

      expect(getComputedStyle(wrapper.header.title.element).color).toBe(
        getComputedStyle(probe).color
      )
      wrapper.unmount()
    })

    test('without a palette the header title stays on the station ink', () => {
      const wrapper = mountCard(
        {},
        { default: () => h(DialogCardHeader, { title: 'x' }) },
        { attach: true }
      )
      const card = wrapper.root.element
      const probe = document.createElement('div')
      probe.className = 'text-ink'
      card.appendChild(probe)

      expect(getComputedStyle(wrapper.header.title.element).color).toBe(
        getComputedStyle(probe).color
      )
      wrapper.unmount()
    })

    test('a caller bgx pattern on a palette card fills with the accent pattern role', () => {
      const wrapper = mountCard(
        { 'data-palette': 'green', class: 'bgx-dot-grid' },
        {},
        { attach: true }
      )
      const card = wrapper.root.element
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
    test('no dialog-card size on the layer → md: sets --content-grid-breakout-max-width to 37.5rem', () => {
      const wrapper = mountCard()
      expect(wrapper.content.attributes('style')).toContain(
        '--content-grid-breakout-max-width: 37.5rem'
      )
    })

    test.each([
      ['sm', '35rem'],
      ['md', '37.5rem'],
      ['lg', '40rem'],
      ['xl', '58rem']
    ])(
      'an %s dialog-card placement sets --content-grid-breakout-max-width to %s',
      (size, width) => {
        const wrapper = mountCard({}, {}, { size })
        expect(wrapper.content.attributes('style')).toContain(
          `--content-grid-breakout-max-width: ${width}`
        )
      }
    )
  })

  // ── mobile classes defeat caller desktop sizing classes ───────

  describe('mobile sizing wins over caller desktop classes', () => {
    test('applies h-full! w-full! rounded-none! on mobile even with a caller class also present', () => {
      placement.value = 'sheet'
      const wrapper = mountCard({ class: 'w-150 h-160' })
      const classes = wrapper.root.classes()

      expect(classes).toContain('h-full!')
      expect(classes).toContain('w-full!')
      expect(classes).toContain('rounded-none!')
      expect(classes).toContain('w-150')
      expect(classes).toContain('h-160')
    })

    test('applies rounded-8 (not the mobile classes) on desktop', () => {
      placement.value = 'center'
      const wrapper = mountCard({ class: 'w-150 h-160' })
      const classes = wrapper.root.classes()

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

      expect(wrapper.content.classes()).toContain('pb-(--dialog-column-pb)')
      expect(wrapper.content.attributes('style')).toContain(
        '--dialog-column-pb: max(0px, calc(env(safe-area-inset-bottom) - var(--keyboard-height, 0px)))'
      )
    })

    test('the content grid pads nothing extra on desktop', () => {
      const wrapper = mountCard()

      expect(wrapper.content.classes()).not.toContain('pb-(--dialog-column-pb)')
      expect(wrapper.content.attributes('style')).toContain('--dialog-column-pb: 0px')
    })
  })

  describe('corner', () => {
    function mountWithCorner() {
      return mountCard(
        {},
        {
          default: () =>
            h(
              'div',
              {
                style:
                  'min-height: 200px; padding-bottom: var(--dialog-foot-pb); display: flex; align-items: flex-end'
              },
              h('div', { 'data-testid': 'foot-row', style: 'height: 20px; width: 100%' })
            ),
          corner: () =>
            h('div', { 'data-testid': 'corner-child', style: 'width: 10px; height: 10px' })
        },
        { attach: true }
      )
    }

    test.each([
      ['desktop', 'center'],
      ['mobile', 'sheet']
    ])('on %s the corner box is a base button wide and an xl button tall', (_, value) => {
      placement.value = value
      const wrapper = mountWithCorner()
      const box = wrapper.corner.element.getBoundingClientRect()

      expect(box.width).toBe(40)
      expect(box.height).toBe(50)
      wrapper.unmount()
    })

    test.each([
      ['desktop', 'center'],
      ['mobile', 'sheet']
    ])("on %s the corner box's bottom meets the footer row's content bottom", (_, value) => {
      placement.value = value
      const wrapper = mountWithCorner()
      const corner = wrapper.corner.element.getBoundingClientRect()
      const foot = SlotProbe.in(wrapper, 'foot-row').root.element.getBoundingClientRect()

      expect(corner.bottom).toBeCloseTo(foot.bottom, 0)
      wrapper.unmount()
    })

    test('pins the corner content to the bottom of the box', () => {
      const wrapper = mountWithCorner()
      const corner = wrapper.corner.element.getBoundingClientRect()
      const child = SlotProbe.in(wrapper, 'corner-child').root.element.getBoundingClientRect()

      expect(child.bottom).toBeCloseTo(corner.bottom, 0)
      wrapper.unmount()
    })
  })

  describe('caller attrs land on the card root', () => {
    test('a caller class styles the dialog-card element', () => {
      const wrapper = mountCard({ class: 'bgx-dot-grid bgx-size-15' }, {}, { attach: true })

      const card_style = getComputedStyle(wrapper.root.element)
      expect(card_style.getPropertyValue('--bgx-image')).not.toBe('')
      expect(card_style.getPropertyValue('--bgx-size')).not.toBe('')

      wrapper.unmount()
    })

    test('a caller data-testid replaces the card testid on the root', () => {
      const wrapper = mountCard({ 'data-testid': 'checkout' })

      expect(wrapper.reblocked('checkout').root.exists()).toBe(true)
      expect(wrapper.root.exists()).toBe(false)
    })
  })

  describe('--dialog-foot-pb', () => {
    test('is the dialog padding on desktop', () => {
      placement.value = 'center'
      const desktop = mountCard()

      expect(desktop.content.attributes('style')).toContain('--dialog-foot-pb: var(--dialog-px)')
    })
  })

  describe('mobile viewport', () => {
    test('content grid padding is 0px on mobile', () => {
      placement.value = 'sheet'
      const mobile = mountCard()

      expect(mobile.content.attributes('style')).toContain('--content-grid-padding: 0px')
    })

    test('content grid padding is the dialog padding on desktop', () => {
      placement.value = 'center'
      const desktop = mountCard()

      expect(desktop.content.attributes('style')).toContain(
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
      expect(wrapper.content.attributes('style')).toContain(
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
      const wrapper = mountCard({}, {}, { size: 'lg' })
      const style = wrapper.content.attributes('style')

      expect(style).toContain('--content-grid-max-width: 37rem')
      expect(style).not.toContain('--content-grid-max-width: 100%')
    })

    test('resolves to the same size default on desktop as on mobile', () => {
      placement.value = 'center'
      const wrapper = mountCard({}, {}, { size: 'lg' })
      expect(wrapper.content.attributes('style')).toContain('--content-grid-max-width: 37rem')
    })

    test.each([
      ['sm', '25rem'],
      ['md', '32.5rem'],
      ['lg', '37rem']
    ])(
      'an %s dialog-card placement hands down the fixed width %s, not a percentage, on mobile',
      (size, expected_width) => {
        placement.value = 'sheet'
        const wrapper = mountCard({}, {}, { size })
        const style = wrapper.content.attributes('style')

        expect(style).toContain(`--content-grid-max-width: ${expected_width}`)
        expect(style).not.toMatch(/--content-grid-max-width:\s*\d+%/)
      }
    )
  })

  // ── --content-grid-breakout-max-width is unaffected by viewport

  describe('--content-grid-breakout-max-width unaffected by viewport', () => {
    test('resolves to the same value on mobile and desktop for a given size', () => {
      placement.value = 'sheet'
      const mobile = mountCard({}, {}, { size: 'lg' })
      const mobile_style = mobile.content.attributes('style')

      placement.value = 'center'
      const desktop = mountCard({}, {}, { size: 'lg' })
      const desktop_style = desktop.content.attributes('style')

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
      const classes = wrapper.root.classes()

      expect(classes).toContain('h-full!')
      expect(classes).toContain('w-full!')
      expect(classes).toContain('rounded-none!')
    })
  })

  describe('dialog insets', () => {
    test('are zero on desktop', () => {
      const style = mountCard().content.attributes('style')

      expect(style).toContain('--dialog-inset-start: 0px')
      expect(style).toContain('--dialog-inset-end: 0px')
    })

    test('follow the content padding on mobile', () => {
      placement.value = 'sheet'
      const style = mountCard().content.attributes('style')

      expect(style).toContain('--dialog-inset-start: var(--content-start)')
      expect(style).toContain('--dialog-inset-end: var(--content-end)')
    })

    test('the content column never writes the frame content padding', () => {
      placement.value = 'sheet'
      dock_lane.value = 'os'
      const style = mountCard().content.attributes('style')

      expect(style).not.toMatch(/--content-start:/)
      expect(style).not.toMatch(/--content-end:/)
    })
  })

  describe('lane mode', () => {
    test('marks the content column on mobile beside an OS lane', () => {
      placement.value = 'sheet'
      dock_lane.value = 'os'

      expect(mountCard().content.attributes('data-dialog-lane')).toBe('true')
    })

    test('leaves the content column unmarked on desktop beside an OS lane', () => {
      dock_lane.value = 'os'

      expect(mountCard().content.attributes('data-dialog-lane')).toBeUndefined()
    })

    test.each(['app', 'none', null])(
      'leaves the content column unmarked on mobile with a %s lane',
      (lane) => {
        placement.value = 'sheet'
        dock_lane.value = lane

        expect(mountCard().content.attributes('data-dialog-lane')).toBeUndefined()
      }
    )
  })
})

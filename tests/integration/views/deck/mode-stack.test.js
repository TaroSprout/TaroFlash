import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import { ref, nextTick } from 'vue'

const { isMobileRef, roomyState } = vi.hoisted(() => ({
  isMobileRef: {},
  roomyState: { roomy: null, useColumnWidth: null }
}))
vi.mock('@/composables/ui/column-width', async () => {
  const { ref } = await import('vue')
  roomyState.roomy = ref(true)
  Object.defineProperty(isMobileRef, 'value', {
    get: () => !roomyState.roomy.value,
    set: (v) => {
      roomyState.roomy.value = !v
    }
  })
  const atLeast = vi.fn(() => roomyState.roomy)
  roomyState.useColumnWidth = vi.fn(() => ({ atLeast }))
  roomyState.atLeast = atLeast
  return { useColumnWidth: roomyState.useColumnWidth }
})

vi.mock('@/utils/animations/deck-view/card-overlay', () => ({
  captureModeSwitch: vi.fn(() => ({ from_y: 0, settle_y: 0, stack_top: 0 })),
  distanceToViewportBottom: vi.fn(() => 0),
  fadeScaleEnter: vi.fn((_el, done) => done?.()),
  fadeScaleLeave: vi.fn((_el, _vp, done) => done?.()),
  primeOverlayBelow: vi.fn(),
  slideOverlayUp: vi.fn((_el, done) => done?.()),
  settleOverlay: vi.fn(),
  slideOverlayDown: vi.fn((_el, _vp, done) => done?.()),
  cancelOverlayAnimation: vi.fn()
}))

// Panes in DECK_MODES are plain synchronous components; mock the whole
// registry with synchronous stubs so shallowMount can find them by name.
vi.mock('@/views/deck/modes.ts', async () => {
  const { defineComponent, h } = await import('vue')
  const makePane = (name, testid) =>
    defineComponent({ name, setup: () => () => h('div', { 'data-testid': testid }) })
  const CardGrid = makePane('CardGrid', 'card-grid-stub')
  const CardEditor = makePane('CardEditor', 'card-editor-stub')
  const CardImportPane = makePane('CardImportPane', 'card-import-pane-stub')
  return {
    DECK_MODES: {
      view: { pane: CardGrid },
      edit: { pane: CardEditor },
      import: { pane: CardImportPane }
    }
  }
})

import ModeStack from '@/views/deck/mode-stack.vue'
import { deckViewShellKey } from '@/views/deck/composables/view-shell'
import { slideOverlayUp } from '@/utils/animations/deck-view/card-overlay'

function makeShell(mode = 'view') {
  const mode_ref = ref(mode)
  const is_view = ref(mode === 'view')
  return { mode: mode_ref, is_view, notifyModeSettled: vi.fn() }
}

function mount(shell = makeShell()) {
  return shallowMount(ModeStack, {
    global: {
      provide: { [deckViewShellKey]: shell },
      // use the real <Transition> so v-show actually toggles display; the
      // card-overlay hooks are mocked to complete synchronously
      stubs: { transition: false }
    }
  })
}

describe('ModeStack', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    isMobileRef.value = false
  })

  test('measures the content column of its own stack against the md token', () => {
    const wrapper = mount()
    expect(roomyState.useColumnWidth).toHaveBeenCalledWith(expect.anything(), 'content')
    expect(roomyState.useColumnWidth.mock.calls[0][0].value).toBe(wrapper.element)
    expect(roomyState.atLeast).toHaveBeenCalledWith('--column-content-md')
  })

  test('renders the mode-stack root as a positioned container', () => {
    const wrapper = mount()
    expect(wrapper.attributes('data-testid')).toBe('deck-view__mode-stack')
    expect(wrapper.classes()).toContain('relative')
  })

  // The grid is kept mounted (v-show) so it never pays a re-mount cost; only
  // the overlay panes (editor / importer) mount per mode. v-show drives its
  // visibility, so assert on the display style rather than presence.
  const gridDisplay = (wrapper) => wrapper.findComponent({ name: 'CardGrid' }).element.style.display

  test('shows the card-grid in view mode, with no overlay mounted', () => {
    const wrapper = mount(makeShell('view'))
    expect(gridDisplay(wrapper)).not.toBe('none')
    expect(wrapper.findComponent({ name: 'CardEditor' }).exists()).toBe(false)
    expect(wrapper.findComponent({ name: 'CardImportPane' }).exists()).toBe(false)
  })

  test('mounts the card-editor and hides (not unmounts) the grid in edit mode', () => {
    const wrapper = mount(makeShell('edit'))
    expect(wrapper.findComponent({ name: 'CardEditor' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'CardGrid' }).exists()).toBe(true)
    expect(gridDisplay(wrapper)).toBe('none')
    expect(wrapper.findComponent({ name: 'CardImportPane' }).exists()).toBe(false)
  })

  test('mounts the import pane and hides the grid in import mode', () => {
    const wrapper = mount(makeShell('import'))
    expect(wrapper.findComponent({ name: 'CardImportPane' }).exists()).toBe(true)
    expect(gridDisplay(wrapper)).toBe('none')
    expect(wrapper.findComponent({ name: 'CardEditor' }).exists()).toBe(false)
  })

  test('swaps grid for editor when mode flips view → edit (grid stays mounted)', async () => {
    const shell = makeShell('view')
    const wrapper = mount(shell)
    expect(gridDisplay(wrapper)).not.toBe('none')

    shell.mode.value = 'edit'
    shell.is_view.value = false
    await nextTick()
    await nextTick()

    expect(wrapper.findComponent({ name: 'CardGrid' }).exists()).toBe(true)
    expect(gridDisplay(wrapper)).toBe('none')
    expect(wrapper.findComponent({ name: 'CardEditor' }).exists()).toBe(true)
  })

  test('forwards w-full to the active pane', () => {
    const wrapper = mount(makeShell('edit'))
    expect(wrapper.findComponent({ name: 'CardEditor' }).classes()).toContain('w-full')
  })

  // ── notifyModeSettled — called from overlay enter and grid enter completions

  test('calls shell.notifyModeSettled after the overlay pane finishes entering', async () => {
    const shell = makeShell('view')
    mount(shell)

    shell.mode.value = 'edit'
    shell.is_view.value = false
    await nextTick()
    await nextTick()

    // The slideOverlayUp mock calls done immediately, triggering after-enter
    // which calls notifyModeSettled
    expect(shell.notifyModeSettled).toHaveBeenCalled()
  })

  test('calls shell.notifyModeSettled after the grid pane finishes entering', async () => {
    const shell = makeShell('edit')
    mount(shell)

    shell.mode.value = 'view'
    shell.is_view.value = true
    await nextTick()
    await nextTick()

    // The fadeScaleEnter mock calls done immediately, triggering grid enter
    // completion which calls notifyModeSettled
    expect(shell.notifyModeSettled).toHaveBeenCalled()
  })

  // Regression: spamming the mode toggle interrupts the slide mid-flight. Vue
  // fires enter-cancelled instead of after-enter, so a counter that only
  // decremented in after-enter latched `is_transitioning` on forever — leaving
  // the clip (overflow-hidden + min-height) stuck and the page scrolled past
  // its content. The in-flight Set must release on cancellation.
  test('releases the clip when a mode flip is interrupted mid-slide', async () => {
    const shell = makeShell('view')
    const wrapper = mount(shell)

    // Hold the overlay slide open so its enter stays in flight (done uncalled).
    slideOverlayUp.mockImplementationOnce(() => {})

    shell.mode.value = 'edit'
    shell.is_view.value = false
    await nextTick()
    await nextTick()

    expect(wrapper.classes()).toContain('overflow-hidden')

    // Interrupt before the slide finishes — the entering overlay is yanked,
    // firing enter-cancelled.
    shell.mode.value = 'view'
    shell.is_view.value = true
    await nextTick()
    await nextTick()

    expect(wrapper.classes()).not.toContain('overflow-hidden')
    expect(wrapper.attributes('style') ?? '').not.toContain('min-height')
  })

  // ── below md: crossfade, never a clip/min-height transition ──

  describe('below md (mobile crossfade)', () => {
    test('a mode flip below md applies neither overflow-hidden nor min-height', async () => {
      isMobileRef.value = true
      const shell = makeShell('view')
      const wrapper = mount(shell)

      shell.mode.value = 'edit'
      shell.is_view.value = false
      await nextTick()
      await nextTick()

      expect(wrapper.classes()).not.toContain('overflow-hidden')
      expect(wrapper.attributes('style') ?? '').not.toContain('min-height')
    })

    test('slideOverlayUp is never called below md — the overlay crossfades instead', async () => {
      isMobileRef.value = true
      const shell = makeShell('view')
      mount(shell)

      shell.mode.value = 'edit'
      shell.is_view.value = false
      await nextTick()
      await nextTick()

      expect(slideOverlayUp).not.toHaveBeenCalled()
    })
  })

  describe('at md and above (desktop slide)', () => {
    test('a mode flip at md+ applies overflow-hidden while the overlay slides in', async () => {
      isMobileRef.value = false
      const shell = makeShell('view')
      const wrapper = mount(shell)

      slideOverlayUp.mockImplementationOnce(() => {}) // hold the slide open mid-flight

      shell.mode.value = 'edit'
      shell.is_view.value = false
      await nextTick()
      await nextTick()

      expect(wrapper.classes()).toContain('overflow-hidden')
    })

    test('slideOverlayUp drives the overlay in at md and above', async () => {
      isMobileRef.value = false
      const shell = makeShell('view')
      mount(shell)

      shell.mode.value = 'edit'
      shell.is_view.value = false
      await nextTick()
      await nextTick()

      expect(slideOverlayUp).toHaveBeenCalled()
    })
  })
})

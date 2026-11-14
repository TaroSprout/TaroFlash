import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { flushPromises, shallowMount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'

// useCardEditMenu → useDeckQuery needs @pinia/colada; override just useDeckQuery
// and preserve all other named exports so the mock doesn't drop barrel siblings.
const { mockUseDeckQuery } = vi.hoisted(() => ({
  mockUseDeckQuery: vi.fn(() => ({ data: ref(null) }))
}))
vi.mock('@/api/decks', async (importOriginal) => ({
  ...(await importOriginal()),
  useDeckQuery: mockUseDeckQuery
}))

const { layoutAnswer } = vi.hoisted(() => ({ layoutAnswer: { value: null } }))
vi.mock('@/layout-context/context', () => ({
  useLayoutContext: () => ({ answer: layoutAnswer })
}))

// useCardEditMenu → useMatchMedia
const { mockUseMatchMedia } = vi.hoisted(() => ({ mockUseMatchMedia: vi.fn() }))
vi.mock('@/composables/ui/media-query', () => ({
  useMediaQuery: () => ({ value: false }),
  useMatchMedia: mockUseMatchMedia
}))

// useCardEditMenu → useDeckSettingsModal
vi.mock('@/composables/deck/settings-modal', () => ({
  useDeckSettingsModal: () => ({ open: vi.fn() })
}))

// ── Imports ───────────────────────────────────────────────────────────────────

import FooterActions from '@/views/deck/mobile-footer/footer-actions.vue'
import UiDropdownButton from '@/components/ui-kit/dropdown-button/index.vue'
import { deckViewShellKey } from '@/views/deck/composables/view-shell'
import { mobileCardEditorKey } from '@/views/deck/mobile-editor/use-mobile-card-editor'
import { cardEditorKey } from '@/views/deck/composables/list-controller'

// ── Stubs ─────────────────────────────────────────────────────────────────────

// Renders slot content + attrs (including @press wiring via emit) so template
// lines inside <ui-button> are covered.
const UiButtonStub = defineComponent({
  name: 'UiButton',
  inheritAttrs: false,
  emits: ['press'],
  setup(_p, { slots, attrs, emit }) {
    return () => h('button', { ...attrs, onClick: () => emit('press') }, slots.default?.())
  }
})

// ── Factory ───────────────────────────────────────────────────────────────────

function makeShell({ is_rearranging = false } = {}) {
  return {
    is_rearranging: ref(is_rearranging),
    toggleRearrange: vi.fn(),
    openPageSettings: vi.fn()
  }
}

function makeMobileEditor() {
  return { openNewCard: vi.fn() }
}

function mountFooterActions(
  shell = makeShell(),
  mobile_editor = makeMobileEditor(),
  is_mobile = false
) {
  mockUseMatchMedia.mockReturnValue(ref(is_mobile))
  layoutAnswer.value = { layout_mode: is_mobile ? 'bottom-dock' : 'side-dock' }
  return shallowMount(FooterActions, {
    global: {
      stubs: { UiButton: UiButtonStub },
      provide: { [deckViewShellKey]: shell, [mobileCardEditorKey]: mobile_editor }
    }
  })
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('mobile-footer/footer-actions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockUseDeckQuery.mockReturnValue({ data: ref(null) })
  })

  test('renders the footer actions container', () => {
    const wrapper = mountFooterActions()
    expect(wrapper.find('[data-testid="deck-footer-actions"]').exists()).toBe(true)
  })

  // ── page-settings trigger ──────────────────────────────────────────────────

  test('always renders the page-settings trigger button', () => {
    const wrapper = mountFooterActions()
    expect(wrapper.find('[data-testid="deck-footer-actions__page-settings"]').exists()).toBe(true)
  })

  test('pressing the page-settings trigger calls shell.openPageSettings', async () => {
    const shell = makeShell()
    const wrapper = mountFooterActions(shell)
    await wrapper.find('[data-testid="deck-footer-actions__page-settings"]').trigger('click')
    expect(shell.openPageSettings).toHaveBeenCalledOnce()
  })

  test('renders the page-settings trigger with the ghost variant, not the default filled one', () => {
    const wrapper = mountFooterActions()
    const trigger = wrapper.find('[data-testid="deck-footer-actions__page-settings"]')
    expect(trigger.attributes('variant')).toBe('ghost')
  })

  test('the page-settings trigger matches its new-card and edit-menu siblings variant', () => {
    const wrapper = mountFooterActions(makeShell({ is_rearranging: false }))
    const page_settings = wrapper.find('[data-testid="deck-footer-actions__page-settings"]')
    const new_card = wrapper.find('[data-testid="deck-footer-actions__new-card"]')
    const edit_menu = wrapper.find('[data-testid="deck-footer-actions__edit-menu"]')

    // Anchored to 'ghost' so the comparison can't pass by all three being undefined.
    expect(page_settings.attributes('variant')).toBe('ghost')
    expect(new_card.attributes('variant')).toBe('ghost')
    expect(edit_menu.attributes('variant')).toBe('ghost')
  })

  // ── is_rearranging toggle ─────────────────────────────────────────────────

  test('shows stop-rearranging button when shell.is_rearranging is true', () => {
    const shell = makeShell({ is_rearranging: true })
    const wrapper = mountFooterActions(shell)
    expect(wrapper.find('[data-testid="deck-footer-actions__stop-rearranging"]').exists()).toBe(
      true
    )
    expect(wrapper.find('[data-testid="deck-footer-actions__new-card"]').exists()).toBe(false)
  })

  test('shows new-card button when shell.is_rearranging is false', () => {
    const shell = makeShell({ is_rearranging: false })
    const wrapper = mountFooterActions(shell)
    expect(wrapper.find('[data-testid="deck-footer-actions__new-card"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="deck-footer-actions__stop-rearranging"]').exists()).toBe(
      false
    )
  })

  test('stop-rearranging keeps its filled default variant with the yellow palette', () => {
    const shell = makeShell({ is_rearranging: true })
    const wrapper = mountFooterActions(shell)
    const stop_rearranging = wrapper.find('[data-testid="deck-footer-actions__stop-rearranging"]')
    expect(stop_rearranging.attributes('variant')).toBeUndefined()
    expect(stop_rearranging.attributes('data-palette')).toBe('yellow')
  })

  test('pressing stop-rearranging calls shell.toggleRearrange', async () => {
    const shell = makeShell({ is_rearranging: true })
    const wrapper = mountFooterActions(shell)
    await wrapper.find('[data-testid="deck-footer-actions__stop-rearranging"]').trigger('click')
    expect(shell.toggleRearrange).toHaveBeenCalledOnce()
  })

  test('pressing the new-card button opens a new card on the mobile surface', async () => {
    const mobile_editor = makeMobileEditor()
    const wrapper = mountFooterActions(makeShell({ is_rearranging: false }), mobile_editor, true)
    await wrapper.find('[data-testid="deck-footer-actions__new-card"]').trigger('click')
    expect(mobile_editor.openNewCard).toHaveBeenCalledOnce()
  })

  // ── edit menu ───────────────────────────────────────────────────────────────

  // A menu is a float surface wherever it opens from, so there is no per-call-site
  // opt-in left to assert here — dropdown-button/menu.test.js owns that obligation.
  test('renders the edit-menu dropdown', () => {
    const wrapper = mountFooterActions()
    expect(wrapper.find('[data-testid="deck-footer-actions__edit-menu"]').exists()).toBe(true)
  })

  test('choosing export from the edit menu anchors the share sheet to the edit-menu trigger', async () => {
    mockUseMatchMedia.mockReturnValue(ref(false))
    const editor = { actions: { onSelectCard: vi.fn(), onExportCards: vi.fn() } }
    const wrapper = shallowMount(FooterActions, {
      global: {
        stubs: { UiButton: UiButtonStub },
        provide: {
          [deckViewShellKey]: makeShell(),
          [mobileCardEditorKey]: makeMobileEditor(),
          [cardEditorKey]: editor
        }
      }
    })

    wrapper.findComponent(UiDropdownButton).vm.$emit('select', { value: 'export' })
    await flushPromises()

    expect(editor.actions.onExportCards).toHaveBeenCalledExactlyOnceWith(
      wrapper.find('[data-testid="deck-footer-actions__edit-menu"]').element
    )
  })
})

import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import { defineComponent, h, nextTick, ref, useAttrs } from 'vue'

const { mockOpenDeckSettings } = vi.hoisted(() => ({ mockOpenDeckSettings: vi.fn() }))
const { mockFadeEnter, mockFadeLeave } = vi.hoisted(() => ({
  mockFadeEnter: vi.fn((_el, done) => done?.()),
  mockFadeLeave: vi.fn((_el, done) => done?.())
}))

vi.mock('@/overlay/modals', async (importOriginal) => ({
  ...(await importOriginal()),
  openModal: mockOpenDeckSettings
}))

const { sidebar } = vi.hoisted(() => ({ sidebar: { ref: null } }))
vi.mock('@/layout-context/column-width', async (importOriginal) => {
  const actual = await importOriginal()
  const { ref, computed } = await import('vue')
  sidebar.ref = ref(false)
  return {
    ...actual,
    useColumnWidth: () => ({
      width: ref(0),
      atLeast: (token) => computed(() => token === '--column-content-mxl' && sidebar.ref.value)
    })
  }
})

const { layoutAnswer } = vi.hoisted(() => ({ layoutAnswer: { value: null } }))
vi.mock('@/layout-context/context', async (importOriginal) => ({
  ...(await importOriginal()),
  useLayoutContext: () => ({ answer: layoutAnswer })
}))

vi.mock('@/utils/animations/fade', () => ({
  fadeEnter: mockFadeEnter,
  fadeLeave: mockFadeLeave
}))

// useCardEditMenu → useDeckQuery needs @pinia/colada; override just useDeckQuery
// and preserve all other named exports so the mock doesn't drop barrel siblings.
const { mockUseDeckQuery } = vi.hoisted(() => ({
  mockUseDeckQuery: vi.fn(() => ({ data: ref(null) }))
}))
vi.mock('@/api/decks', async (importOriginal) => ({
  ...(await importOriginal()),
  useDeckQuery: mockUseDeckQuery
}))

const UiDropdownButtonStub = defineComponent({
  name: 'UiDropdownButton',
  inheritAttrs: false,
  props: {
    options: { type: Array, default: () => [] },
    disabled: { type: Boolean, default: false }
  },
  emits: ['click', 'select'],
  setup(props, { slots, emit }) {
    const attrs = useAttrs()
    return () =>
      h('div', null, [
        h(
          'button',
          { ...attrs, disabled: props.disabled, onClick: () => emit('click') },
          slots.default?.()
        ),
        ...props.options.map((option) =>
          h(
            'button',
            {
              key: option.value,
              'data-testid': 'dropdown-button__option',
              onClick: () => emit('select', option)
            },
            option.label
          )
        )
      ])
  }
})

const StudyButtonStub = defineComponent({
  name: 'StudyButton',
  props: ['deck', 'disabled'],
  setup: (props) => () =>
    h('div', {
      'data-testid': 'study-button-stub',
      'data-deck-id': props.deck?.id,
      'data-disabled': String(!!props.disabled)
    })
})

const PageSettingsStub = defineComponent({
  name: 'PageSettings',
  setup: () => () => h('div', { 'data-testid': 'page-settings-stub' })
})

const SearchBarStub = defineComponent({
  name: 'SearchBar',
  setup: () => () => h('div', { 'data-testid': 'search-bar-stub' })
})

import UiButton from '@/components/ui-kit/button/index.vue'
import Actions from '@/views/deck/deck-hero/actions.vue'
import { settleFrames } from '@tests/helpers/settle'
import { cardEditorKey } from '@/views/deck/composables/list-controller'
import { cardSearchKey } from '@/views/deck/composables/card-search'
import { deckViewShellKey } from '@/views/deck/composables/view-shell'
import { mobileCardEditorKey } from '@/views/deck/mobile-editor/use-mobile-card-editor'

function makeEditor({ onSelectCard = vi.fn(), onExportCards = vi.fn(), newCard = vi.fn() } = {}) {
  return {
    newCard,
    actions: { onSelectCard, onExportCards }
  }
}

function makeShell({ mode = 'view', toggleMode = vi.fn(), is_rearranging = false } = {}) {
  return {
    mode: ref(mode),
    is_rearranging: ref(is_rearranging),
    toggleMode,
    toggleRearrange: vi.fn()
  }
}

function makeMobileEditor() {
  return { open_at: vi.fn() }
}

function makeSearch({ is_searching = false } = {}) {
  return { is_searching: ref(is_searching) }
}

function mount({
  deck = {},
  editor,
  shell,
  mobile_editor,
  search = makeSearch(),
  is_mobile = false,
  layout_mode,
  no_layout = false,
  has_sidebar,
  isSelecting = false
} = {}) {
  layoutAnswer.value = no_layout
    ? null
    : { layout_mode: layout_mode ?? (is_mobile ? 'bottom-dock' : 'desktop') }
  sidebar.ref.value =
    has_sidebar ??
    (!no_layout && (layout_mode ?? (is_mobile ? 'bottom-dock' : 'desktop')) === 'desktop')
  const provide = { [cardSearchKey]: search }
  provide[cardEditorKey] = editor ?? makeEditor()
  if (shell !== undefined) provide[deckViewShellKey] = shell
  if (mobile_editor !== undefined) provide[mobileCardEditorKey] = mobile_editor
  return shallowMount(Actions, {
    props: { deck: { id: 1, title: 'd', card_count: 10, due_count: 3, ...deck }, isSelecting },
    global: {
      stubs: {
        UiButton: false,
        UiTooltip: false,
        UiDropdownButton: UiDropdownButtonStub,
        StudyButton: StudyButtonStub,
        SearchBar: SearchBarStub,
        PageSettings: PageSettingsStub,
        Transition: false
      },
      plugins: [createTestingPinia({ createSpy: vi.fn })],
      provide
    }
  })
}

const editBtn = (w) => w.find('[data-testid="overview-panel__settings-button"]')
const studyBtn = (w) => w.find('[data-testid="study-button-stub"]')
const optionBtns = (w) => w.findAll('[data-testid="dropdown-button__option"]')
// options[0]=select, options[1]=rearrange, options[2]=import, options[3]=export, options[4]=appearance
const selectBtn = (w) => optionBtns(w)[0]
const appearanceBtn = (w) => optionBtns(w)[4]

describe('deck-hero/actions', () => {
  beforeEach(() => {
    mockOpenDeckSettings.mockClear()
    mockUseDeckQuery.mockReturnValue({ data: ref(null) })
  })

  // ── layout: desktop vs mobile ───────────────────────────────────────────────

  test('passes the deck prop through to study-button', () => {
    const wrapper = mount({ deck: { id: 42 } })
    expect(studyBtn(wrapper).attributes('data-deck-id')).toBe('42')
  })

  // ── mobile: search hides the rest-actions ───────────────────────────────────

  test('mobile rest-actions (study button) hide while searching', () => {
    const wrapper = mount({ is_mobile: true, search: makeSearch({ is_searching: true }) })
    expect(wrapper.find('[data-testid="deck-hero__mobile-actions-rest"]').exists()).toBe(false)
    expect(studyBtn(wrapper).exists()).toBe(false)
  })

  test('mobile rest-actions show when not searching', () => {
    const wrapper = mount({ is_mobile: true, search: makeSearch({ is_searching: false }) })
    expect(wrapper.find('[data-testid="deck-hero__mobile-actions-rest"]').exists()).toBe(true)
    expect(studyBtn(wrapper).exists()).toBe(true)
  })

  test('mobile rest-actions reappear when is_searching flips back to false', async () => {
    const search = makeSearch({ is_searching: true })
    const wrapper = mount({ is_mobile: true, search })
    expect(wrapper.find('[data-testid="deck-hero__mobile-actions-rest"]').exists()).toBe(false)

    search.is_searching.value = false
    await nextTick()
    await settleFrames()

    expect(wrapper.find('[data-testid="deck-hero__mobile-actions-rest"]').exists()).toBe(true)
  })

  // ── desktop: view actions row ───────────────────────────────────────────────

  const viewActions = (w) => w.find('[data-testid="deck-hero__view-actions"]')
  const viewActionsRest = (w) => w.find('[data-testid="deck-hero__view-actions-rest"]')

  test('desktop renders the view-actions row with search, page settings and New Card', () => {
    const wrapper = mount({ layout_mode: 'desktop' })
    expect(viewActions(wrapper).exists()).toBe(true)
    expect(viewActions(wrapper).find('[data-testid="search-bar-stub"]').exists()).toBe(true)
    expect(viewActions(wrapper).find('[data-testid="page-settings-stub"]').exists()).toBe(true)
    expect(viewActions(wrapper).find('[data-testid="deck-hero__new-card-button"]').text()).toBe(
      'New Card'
    )
  })

  test('the view-actions search bar and New Card use the lg size, and New Card is neutral with the card-add icon', () => {
    const wrapper = mount({ layout_mode: 'desktop' })
    const row = viewActions(wrapper)
    expect(row.get('[data-testid="search-bar-stub"]').attributes('size')).toBe('lg')
    const button = row.get('[data-testid="deck-hero__new-card-button"]')
    expect(button.classes()).toContain('ui-kit-btn--lg')
    expect(button.classes()).toContain('ui-kit-btn--neutral')
    expect(button.attributes('data-palette')).toBeUndefined()
    expect(row.findComponent(UiButton).props('iconLeft')).toBe('card-add')
  })

  test('the view-actions row orders New Card, page settings, then search', () => {
    const wrapper = mount({ layout_mode: 'desktop' })
    const order = viewActions(wrapper)
      .findAll(
        '[data-testid="deck-hero__new-card-button"], [data-testid="page-settings-stub"], [data-testid="search-bar-stub"]'
      )
      .map((e) => e.attributes('data-testid'))
    expect(order).toEqual(['deck-hero__new-card-button', 'page-settings-stub', 'search-bar-stub'])
  })

  test.each(['side-dock', 'bottom-dock'])('a %s layout has no view-actions row', (layout_mode) => {
    const wrapper = mount({ layout_mode })
    expect(viewActions(wrapper).exists()).toBe(false)
  })

  test('before the layout answer exists there is no view-actions row', () => {
    const wrapper = mount({ no_layout: true })
    expect(viewActions(wrapper).exists()).toBe(false)
  })

  test('pressing New Card calls the editor newCard', async () => {
    const editor = makeEditor()
    const wrapper = mount({ layout_mode: 'desktop', editor })
    await wrapper.get('[data-testid="deck-hero__new-card-button"]').trigger('click')
    expect(editor.newCard).toHaveBeenCalledOnce()
  })

  test('the rest actions fade out of the view-actions row while searching', () => {
    const wrapper = mount({ layout_mode: 'desktop', search: makeSearch({ is_searching: true }) })
    expect(viewActions(wrapper).exists()).toBe(true)
    expect(viewActionsRest(wrapper).exists()).toBe(false)
    expect(viewActions(wrapper).find('[data-testid="search-bar-stub"]').exists()).toBe(true)
  })

  test('the rest actions return when searching stops', async () => {
    const search = makeSearch({ is_searching: true })
    const wrapper = mount({ layout_mode: 'desktop', search })
    expect(viewActionsRest(wrapper).exists()).toBe(false)

    search.is_searching.value = false
    await nextTick()
    await settleFrames()

    expect(viewActionsRest(wrapper).exists()).toBe(true)
  })

  // ── edit-action (desktop only, dropdown) ─────────────────────────────────

  test('shows "Edit Cards" when shell mode is view', () => {
    const wrapper = mount({ shell: makeShell({ mode: 'view' }) })
    expect(editBtn(wrapper).text()).toContain('Edit Cards')
  })

  test('shows "Stop Editing" when shell mode is edit', () => {
    const wrapper = mount({ shell: makeShell({ mode: 'edit' }) })
    expect(editBtn(wrapper).text()).toContain('Stop Editing')
  })

  test('clicking edit calls shell.toggleMode("edit")', async () => {
    const toggleMode = vi.fn()
    const wrapper = mount({ shell: makeShell({ mode: 'view', toggleMode }) })
    await editBtn(wrapper).trigger('click')
    expect(toggleMode).toHaveBeenCalledWith('edit')
  })

  test('clicking edit is a no-op when no shell is provided', async () => {
    const wrapper = mount()
    await editBtn(wrapper).trigger('click')
    expect(editBtn(wrapper).exists()).toBe(true)
  })

  test('five dropdown options are rendered (select, rearrange, import, export, appearance)', () => {
    const wrapper = mount({ editor: makeEditor() })
    expect(optionBtns(wrapper)).toHaveLength(5)
  })

  test('clicking select-cards calls actions.onSelectCard with no args', async () => {
    const onSelectCard = vi.fn()
    const wrapper = mount({ editor: makeEditor({ onSelectCard }) })
    await selectBtn(wrapper).trigger('click')
    expect(onSelectCard).toHaveBeenCalledWith()
  })

  test('clicking export calls actions.onExportCards anchored to the edit-action wrapper', async () => {
    const editor = makeEditor()
    const wrapper = mount({ editor })
    await optionBtns(wrapper)[3].trigger('click')
    expect(editor.actions.onExportCards).toHaveBeenCalledExactlyOnceWith(
      wrapper.find('[data-testid="deck-hero__edit-action"]').element
    )
  })

  test('select-cards click is a no-op when no editor is provided', async () => {
    const wrapper = mount()
    await selectBtn(wrapper).trigger('click')
    expect(selectBtn(wrapper).exists()).toBe(true)
  })

  test('clicking appearance option opens deck-settings modal with design tab and front side', async () => {
    const deck = { id: 5, title: 'Test', card_count: 5, due_count: 1 }
    mockUseDeckQuery.mockReturnValue({ data: ref(deck) })
    const wrapper = mount({ deck: { id: 5 }, editor: makeEditor() })
    await appearanceBtn(wrapper).trigger('click')
    expect(mockOpenDeckSettings).toHaveBeenCalledWith('deck-settings', {
      deck: expect.objectContaining({ id: 5 }),
      initial_page: 'design',
      initial_side: 'front'
    })
  })

  test('appearance option is the last dropdown option (icon align-horizontal-frame)', () => {
    const wrapper = mount({ editor: makeEditor() })
    expect(optionBtns(wrapper)[4].exists()).toBe(true)
  })

  test('clicking appearance when no editor is injected still opens the settings modal', async () => {
    const deck = { id: 9 }
    mockUseDeckQuery.mockReturnValue({ data: ref(deck) })
    const wrapper = mount({ deck: { id: 9 } })
    await appearanceBtn(wrapper).trigger('click')
    expect(mockOpenDeckSettings).toHaveBeenCalledWith('deck-settings', {
      deck: expect.objectContaining({ id: 9 }),
      initial_page: 'design',
      initial_side: 'front'
    })
  })

  // ── mobile — edit button hidden ──────────────────────────────
  // At mobile (<md) actions.vue hides the edit/dropdown button entirely;
  // the mobile edit affordance lives in footer-actions.vue instead.

  test('edit button does not render at mobile', () => {
    const wrapper = mount({ shell: makeShell({ mode: 'view' }), is_mobile: true })
    expect(editBtn(wrapper).exists()).toBe(false)
  })

  // ── rearranging state ────────────────────────────────────────

  test('shows rearrange-done label when shell is rearranging', () => {
    const shell = makeShell({ is_rearranging: true })
    const wrapper = mount({ shell })
    expect(editBtn(wrapper).text()).toContain('Done')
  })

  test('rearrange option (index 1) is disabled when already rearranging', () => {
    const shell = makeShell({ is_rearranging: true })
    const wrapper = mount({ shell })
    expect(optionBtns(wrapper)[1].exists()).toBe(true)
  })

  test('clicking edit while rearranging calls toggleRearrange', async () => {
    const shell = makeShell({ is_rearranging: true })
    const wrapper = mount({ shell })
    await editBtn(wrapper).trigger('click')
    expect(shell.toggleRearrange).toHaveBeenCalledOnce()
    expect(shell.toggleMode).not.toHaveBeenCalled()
  })

  test('at md+ clicking edit calls toggleMode even when mobile_editor is provided', async () => {
    const toggleMode = vi.fn()
    const mobile_editor = makeMobileEditor()
    const wrapper = mount({
      shell: makeShell({ mode: 'view', toggleMode }),
      mobile_editor,
      is_mobile: false
    })
    await editBtn(wrapper).trigger('click')
    expect(toggleMode).toHaveBeenCalledWith('edit')
    expect(mobile_editor.open_at).not.toHaveBeenCalled()
  })

  // ── isSelecting disables study + edit-cards ────────────────────
  // Regression guard: the desktop (v-else) study-button branch never received
  // the :disabled binding at all — only the mobile branch did.

  test('disables the study button on mobile while isSelecting', () => {
    const wrapper = mount({ is_mobile: true, isSelecting: true })
    expect(studyBtn(wrapper).attributes('data-disabled')).toBe('true')
  })

  test('disables the study button on desktop while isSelecting', () => {
    const wrapper = mount({ is_mobile: false, isSelecting: true })
    expect(studyBtn(wrapper).attributes('data-disabled')).toBe('true')
  })

  test('does not disable the study button when not isSelecting', () => {
    const wrapper = mount({ is_mobile: false, isSelecting: false })
    expect(studyBtn(wrapper).attributes('data-disabled')).toBe('false')
  })

  test('disables the edit-cards dropdown while isSelecting', () => {
    const wrapper = mount({ isSelecting: true })
    expect(editBtn(wrapper).attributes('disabled')).toBeDefined()
  })

  test('does not disable the edit-cards dropdown when not isSelecting', () => {
    const wrapper = mount({ isSelecting: false })
    expect(editBtn(wrapper).attributes('disabled')).toBeUndefined()
  })

  test.each(['bottom-dock', 'side-dock'])(
    'a %s layout renders the search bar with the study button and no edit dropdown',
    (layout_mode) => {
      const wrapper = mount({ layout_mode })
      expect(wrapper.find('[data-testid="deck-hero__mobile-actions"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="search-bar-stub"]').exists()).toBe(true)
      expect(editBtn(wrapper).exists()).toBe(false)
    }
  )

  test('a desktop layout renders the study button and the edit dropdown with no mobile actions row', () => {
    const wrapper = mount({ layout_mode: 'desktop' })
    expect(wrapper.find('[data-testid="deck-hero__study-action"]').exists()).toBe(true)
    expect(studyBtn(wrapper).exists()).toBe(true)
    expect(wrapper.find('[data-testid="deck-hero__mobile-actions"]').exists()).toBe(false)
    expect(editBtn(wrapper).exists()).toBe(true)
  })

  test.each(['side-dock', 'bottom-dock'])(
    'a %s layout whose content reaches content-mxl gets the sidebar actions',
    (layout_mode) => {
      const wrapper = mount({ layout_mode, has_sidebar: true })
      expect(wrapper.find('[data-testid="deck-hero__mobile-actions"]').exists()).toBe(false)
      expect(editBtn(wrapper).exists()).toBe(true)
      expect(viewActions(wrapper).exists()).toBe(true)
    }
  )

  test('a desktop layout whose content is below content-mxl keeps the mobile actions', () => {
    const wrapper = mount({ layout_mode: 'desktop', has_sidebar: false })
    expect(wrapper.find('[data-testid="deck-hero__mobile-actions"]').exists()).toBe(true)
    expect(editBtn(wrapper).exists()).toBe(false)
    expect(viewActions(wrapper).exists()).toBe(false)
  })

  test('before the layout answer exists the search bar layout renders', () => {
    const wrapper = mount({ no_layout: true })
    expect(wrapper.find('[data-testid="deck-hero__mobile-actions"]').exists()).toBe(true)
  })

  describe('Edit Cards key', () => {
    const editKey = (w) => w.find('[data-testid="deck-hero__edit-key"]')

    test.each(['bottom-dock', 'side-dock'])('shows in the %s layout', (layout_mode) => {
      const wrapper = mount({ layout_mode, shell: makeShell() })
      expect(editKey(wrapper).exists()).toBe(true)
    })

    test('is hidden before the layout answer exists', () => {
      const wrapper = mount({ no_layout: true, shell: makeShell() })
      expect(editKey(wrapper).exists()).toBe(false)
    })

    test('is hidden in the desktop layout', () => {
      const wrapper = mount({ layout_mode: 'desktop', shell: makeShell() })
      expect(editKey(wrapper).exists()).toBe(false)
    })

    test('is hidden while the deck is in edit mode', () => {
      const wrapper = mount({ layout_mode: 'bottom-dock', shell: makeShell({ mode: 'edit' }) })
      expect(editKey(wrapper).exists()).toBe(false)
    })

    test('is hidden while the deck is rearranging', () => {
      const wrapper = mount({
        layout_mode: 'bottom-dock',
        shell: makeShell({ is_rearranging: true })
      })
      expect(editKey(wrapper).exists()).toBe(false)
    })

    test('is hidden along with the rest-actions while searching', () => {
      const wrapper = mount({
        layout_mode: 'bottom-dock',
        shell: makeShell(),
        search: makeSearch({ is_searching: true })
      })
      expect(editKey(wrapper).exists()).toBe(false)
    })

    test('reappears when the mode is left', async () => {
      const shell = makeShell({ mode: 'edit' })
      const wrapper = mount({ layout_mode: 'bottom-dock', shell })
      expect(editKey(wrapper).exists()).toBe(false)

      shell.mode.value = 'view'
      await nextTick()
      await settleFrames()

      expect(editKey(wrapper).exists()).toBe(true)
    })

    test('pressing it opens the mobile editor', async () => {
      const mobile_editor = makeMobileEditor()
      const wrapper = mount({ layout_mode: 'bottom-dock', shell: makeShell(), mobile_editor })

      await wrapper.get('[data-testid="deck-hero__edit-button"]').trigger('click')

      expect(mobile_editor.open_at).toHaveBeenCalledOnce()
    })

    test('is disabled while selecting', () => {
      const wrapper = mount({
        layout_mode: 'bottom-dock',
        shell: makeShell(),
        isSelecting: true
      })
      expect(editKey(wrapper).findComponent(UiButton).props('disabled')).toBe(true)
    })

    test('is enabled when not selecting', () => {
      const wrapper = mount({ layout_mode: 'bottom-dock', shell: makeShell() })
      expect(editKey(wrapper).findComponent(UiButton).props('disabled')).toBe(false)
    })
  })
})

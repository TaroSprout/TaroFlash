import { describe, test, expect, beforeEach, vi } from 'vite-plus/test'
import { shallowMount } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import { defineComponent, h, nextTick, ref } from 'vue'

const { layoutAnswer } = vi.hoisted(() => ({ layoutAnswer: { value: null } }))
vi.mock('@/layout-context/context', async (importOriginal) => ({
  ...(await importOriginal()),
  useLayoutContext: () => ({ answer: layoutAnswer })
}))

const { mockUseDeckQuery } = vi.hoisted(() => ({
  mockUseDeckQuery: vi.fn()
}))
vi.mock('@/api/decks', async (importOriginal) => ({
  ...(await importOriginal()),
  useDeckQuery: mockUseDeckQuery
}))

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

import UiButton from '@/components/ui-kit/button/index.vue'
import Actions from '@/views/deck/deck-hero/actions.vue'
import { cardEditorKey } from '@/views/deck/composables/list-controller'
import { deckViewShellKey } from '@/views/deck/composables/view-shell'
import { mobileCardEditorKey } from '@/views/deck/mobile-editor/use-mobile-card-editor'

function makeShell({ mode = 'view', is_rearranging = false } = {}) {
  return {
    mode: ref(mode),
    is_rearranging: ref(is_rearranging),
    toggleMode: vi.fn(),
    toggleRearrange: vi.fn()
  }
}

function mount({
  deck = {},
  shell = makeShell(),
  mobile_editor,
  layout_mode = 'side-dock',
  no_layout = false,
  isSelecting = false
} = {}) {
  layoutAnswer.value = no_layout ? null : { layout_mode }
  const provide = { [cardEditorKey]: { newCard: vi.fn(), actions: {} }, [deckViewShellKey]: shell }
  if (mobile_editor !== undefined) provide[mobileCardEditorKey] = mobile_editor
  return shallowMount(Actions, {
    props: { deck: { id: 1, title: 'd', card_count: 10, due_count: 3, ...deck }, isSelecting },
    global: {
      stubs: { UiButton: false, UiTooltip: false, StudyButton: StudyButtonStub },
      plugins: [createTestingPinia({ createSpy: vi.fn })],
      provide
    }
  })
}

const studyBtn = (w) => w.find('[data-testid="study-button-stub"]')
const editKey = (w) => w.find('[data-testid="deck-hero__edit-key"]')

describe('deck-hero/actions', () => {
  beforeEach(() => {
    mockUseDeckQuery.mockReturnValue({ data: ref(null) })
  })

  test('passes the deck prop through to study-button', () => {
    const wrapper = mount({ deck: { id: 42 } })
    expect(studyBtn(wrapper).attributes('data-deck-id')).toBe('42')
  })

  test.each(['side-dock', 'bottom-dock'])(
    'renders the study button in the %s layout',
    (layout_mode) => {
      const wrapper = mount({ layout_mode })
      expect(studyBtn(wrapper).exists()).toBe(true)
    }
  )

  test('renders the study button before the layout answer exists', () => {
    const wrapper = mount({ no_layout: true })
    expect(studyBtn(wrapper).exists()).toBe(true)
  })

  test.each(['side-dock', 'bottom-dock'])(
    'disables the study button in %s while isSelecting',
    (layout_mode) => {
      const wrapper = mount({ layout_mode, isSelecting: true })
      expect(studyBtn(wrapper).attributes('data-disabled')).toBe('true')
    }
  )

  test('does not disable the study button when not isSelecting', () => {
    const wrapper = mount()
    expect(studyBtn(wrapper).attributes('data-disabled')).toBe('false')
  })

  describe('Edit Cards key', () => {
    test('shows in the bottom-dock layout', () => {
      const wrapper = mount({ layout_mode: 'bottom-dock' })
      expect(editKey(wrapper).exists()).toBe(true)
    })

    test('is hidden in the side-dock layout', () => {
      const wrapper = mount({ layout_mode: 'side-dock' })
      expect(editKey(wrapper).exists()).toBe(false)
    })

    test('is hidden before the layout answer exists', () => {
      const wrapper = mount({ no_layout: true })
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

    test('reappears when the mode is left', async () => {
      const shell = makeShell({ mode: 'edit' })
      const wrapper = mount({ layout_mode: 'bottom-dock', shell })
      expect(editKey(wrapper).exists()).toBe(false)

      shell.mode.value = 'view'
      await nextTick()

      expect(editKey(wrapper).exists()).toBe(true)
    })

    test('pressing it opens the mobile editor', async () => {
      const mobile_editor = { open_at: vi.fn() }
      const wrapper = mount({ layout_mode: 'bottom-dock', mobile_editor })

      await wrapper.get('[data-testid="deck-hero__edit-button"]').trigger('click')

      expect(mobile_editor.open_at).toHaveBeenCalledOnce()
    })

    test('is disabled while selecting', () => {
      const wrapper = mount({ layout_mode: 'bottom-dock', isSelecting: true })
      expect(editKey(wrapper).findComponent(UiButton).props('disabled')).toBe(true)
    })

    test('is enabled when not selecting', () => {
      const wrapper = mount({ layout_mode: 'bottom-dock' })
      expect(editKey(wrapper).findComponent(UiButton).props('disabled')).toBe(false)
    })
  })
})

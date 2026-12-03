import { describe, test, expect, vi } from 'vite-plus/test'
import { defineComponent, h, nextTick, reactive, ref, computed, useAttrs } from 'vue'

vi.mock('@/sfx/bus', () => ({ emitSfx: vi.fn() }))
vi.mock('@/platform/media-query', () => ({
  useMediaQuery: () => ({ value: false }),
  useMatchMedia: () => ({ value: false })
}))

import { TabDetails } from '@tests/support/views/deck-settings/sections/tab-details/tab-details'
import DeckSaveButton from '@/views/deck-settings/deck-save-button.vue'
import { deckEditorKey } from '@/composables/deck/editor'
import { windowLayoutKey } from '@/components/layout-kit/paged-window/layout'
import { deckSettingsCloseKey } from '@/views/deck-settings/layout'
import { slotStub } from '@tests/helpers/slot-stub'
import { SlotProbe } from '@tests/support/components/ui-kit/slot-probe/slot-probe'

vi.mock('@/stores/notice-store', () => ({
  useNoticeStore: () => ({ error: vi.fn(), success: vi.fn(), warn: vi.fn() })
}))

const InputStub = defineComponent({
  name: 'UiInput',
  props: {
    value: { type: String, default: '' },
    placeholder: { type: String, default: '' },
    maxLength: { type: Number, default: undefined }
  },
  emits: ['update:value'],
  inheritAttrs: false,
  setup(props, { emit }) {
    const attrs = useAttrs()
    return () =>
      h('input', {
        ...attrs,
        'data-testid': 'ui-input',
        'data-placeholder': props.placeholder,
        maxlength: props.maxLength,
        value: props.value,
        onInput: (e) => emit('update:value', e.target.value)
      })
  }
})

const TextareaStub = defineComponent({
  name: 'UiTextarea',
  props: { value: { type: String, default: '' }, placeholder: { type: String, default: '' } },
  emits: ['update:value'],
  inheritAttrs: false,
  setup(props, { emit }) {
    const attrs = useAttrs()
    return () =>
      h('textarea', {
        ...attrs,
        'data-testid': 'ui-textarea',
        'data-placeholder': props.placeholder,
        value: props.value,
        onInput: (e) => emit('update:value', e.target.value)
      })
  }
})

const ButtonStub = defineComponent({
  name: 'UiButton',
  props: {
    loading: { type: Boolean, default: false },
    disabled: { type: Boolean, default: false }
  },
  emits: ['press'],
  inheritAttrs: false,
  setup(props, { slots, emit }) {
    const attrs = useAttrs()
    return () =>
      h(
        'button',
        {
          type: 'button',
          ...attrs,
          'data-loading': String(!!props.loading),
          'data-disabled': String(!!props.disabled),
          onClick: (e) => emit('press', e)
        },
        slots.default?.()
      )
  }
})

const PassthroughStub = defineComponent({
  inheritAttrs: false,
  setup(_p, { slots }) {
    const attrs = useAttrs()
    return () => h('div', { ...attrs }, slots.default?.())
  }
})

const SaveButtonStub = defineComponent({
  name: 'DeckSaveButton',
  setup: () => slotStub('deck-save-button-stub')
})

function makeEditor(overrides = {}) {
  const draft = reactive({ title: 'My Deck', description: 'A test deck', ...overrides })
  return {
    draft,
    is_dirty: ref(false),
    has_title: computed(() => !!draft.title?.trim()),
    title_error: ref(undefined),
    saveDeck: vi.fn().mockResolvedValue(true)
  }
}

function makeTab(layout = 'phone', editor = makeEditor()) {
  const close = vi.fn()
  const wrapper = TabDetails.mount({
    global: {
      provide: {
        [deckEditorKey]: editor,
        [windowLayoutKey]: computed(() => layout),
        [deckSettingsCloseKey]: close
      },
      stubs: {
        UiInput: InputStub,
        UiTextarea: TextareaStub,
        UiButton: ButtonStub,
        DeckSaveButton: SaveButtonStub,
        SectionList: PassthroughStub
      },
      mocks: { $t: (k) => k }
    }
  })
  return { wrapper, editor, close }
}

describe('TabDetails', () => {
  test('renders the details container', () => {
    const { wrapper } = makeTab()
    expect(wrapper.root.exists()).toBe(true)
  })

  test('renders title input and description textarea', () => {
    const { wrapper } = makeTab()
    expect(wrapper.inputs.exists()).toBe(true)
    expect(SlotProbe.in(wrapper, 'ui-input').root.exists()).toBe(true)
    expect(SlotProbe.in(wrapper, 'ui-textarea').root.exists()).toBe(true)
  })

  test('title input bound to editor.draft.title', async () => {
    const editor = makeEditor({ title: 'Old Title' })
    const { wrapper } = makeTab('phone', editor)
    await SlotProbe.in(wrapper, 'ui-input').root.setValue('New Title')
    expect(editor.draft.title).toBe('New Title')
  })

  test('description textarea bound to editor.draft.description', async () => {
    const editor = makeEditor({ description: 'Old desc' })
    const { wrapper } = makeTab('phone', editor)
    await SlotProbe.in(wrapper, 'ui-textarea').root.setValue('New desc')
    expect(editor.draft.description).toBe('New desc')
  })

  test('title input carries DECK_TITLE_MAX_LENGTH as maxlength', () => {
    const { wrapper } = makeTab()
    expect(SlotProbe.in(wrapper, 'ui-input').root.attributes('maxlength')).toBe('15')
  })

  test('does not render a back button (chrome-driven back replaced the inline button)', () => {
    const { wrapper } = makeTab('phone')
    expect(SlotProbe.in(wrapper, 'deck-back-button-stub').root.exists()).toBe(false)
    expect(wrapper.emitted('back')).toBeUndefined()
  })

  test('save button rendered in phone mode', () => {
    const { wrapper } = makeTab('phone')
    expect(SlotProbe.in(wrapper, 'deck-save-button-stub').root.exists()).toBe(true)
  })

  test('save button not rendered in tablet mode', () => {
    const { wrapper } = makeTab('tablet')
    expect(SlotProbe.in(wrapper, 'deck-save-button-stub').root.exists()).toBe(false)
  })

  test('title input carries the error set on the shared editor instance', () => {
    const editor = makeEditor({ title: '' })
    const { wrapper } = makeTab('phone', editor)
    editor.title_error.value = 'Give this deck a title'
    return nextTick().then(() => {
      expect(SlotProbe.in(wrapper, 'ui-input').root.attributes('error')).toBe(
        'Give this deck a title'
      )
    })
  })
})

describe('TabDetails + DeckSaveButton — shared editor instance', () => {
  test('title_error set by deck-save-button onSave is visible in tab-details rendered error', async () => {
    const editor = makeEditor({ title: '' })
    const close = vi.fn()
    const wrapper = TabDetails.mount({
      global: {
        provide: {
          [deckEditorKey]: editor,
          [windowLayoutKey]: computed(() => 'phone'),
          [deckSettingsCloseKey]: close
        },
        stubs: {
          UiInput: InputStub,
          UiTextarea: TextareaStub,
          UiButton: ButtonStub,
          DeckSaveButton,
          SectionList: PassthroughStub
        },
        mocks: { $t: (k) => k }
      }
    })

    await wrapper.save_button.trigger('click')

    expect(SlotProbe.in(wrapper, 'ui-input').root.attributes('error')).toBe('Give your deck a name')
    expect(close).not.toHaveBeenCalled()
  })
})

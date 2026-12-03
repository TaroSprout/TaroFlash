import { describe, test, expect, vi, beforeEach } from 'vite-plus/test'
import { flushPromises } from '@vue/test-utils'
import { defineComponent, h } from 'vue'

// ── Hoisted mocks ──────────────────────────────────────────────────────────────

const { mockMutateAsync } = vi.hoisted(() => ({
  mockMutateAsync: vi.fn()
}))

vi.mock('@/api/lessons', () => ({
  useCreateLessonCollectionMutation: () => ({
    mutateAsync: mockMutateAsync,
    isLoading: { value: false }
  })
}))

const UiInputStub = defineComponent({
  name: 'UiInput',
  inheritAttrs: false,
  props: ['value'],
  emits: ['update:value', 'keyup'],
  setup(props, { attrs, emit }) {
    return () =>
      h('input', {
        'data-testid': attrs['data-testid'],
        value: props.value,
        onInput: (e) => emit('update:value', e.target.value),
        onKeyup: (e) => e.key === 'Enter' && emit('keyup', e)
      })
  }
})

const UiButtonStub = defineComponent({
  name: 'UiButton',
  inheritAttrs: false,
  props: { disabled: Boolean },
  emits: ['press'],
  setup(props, { slots, attrs, emit }) {
    return () =>
      h(
        'button',
        { ...attrs, disabled: props.disabled, onClick: () => emit('press') },
        slots.default?.()
      )
  }
})

import { CollectionCreateModal } from '@tests/support/views/audio-reader/sections/collection-create-modal/collection-create-modal.js'
import { LAYER_CONTEXT_KEY as OVERLAY_CONTEXT_KEY } from '@/overlay/context'
import { makeOverlayContext } from '@tests/fixtures/overlay'

// ── Helpers ───────────────────────────────────────────────────────────────────

function mountModal(overrides = {}) {
  const close = vi.fn()
  const dismiss = vi.fn()
  return {
    close,
    dismiss,
    wrapper: CollectionCreateModal.mount({
      shallow: true,
      global: {
        stubs: {
          UiInput: UiInputStub,
          UiButton: UiButtonStub,
          AppWindow: false,
          OverlaySurface: false
        },
        provide: { [OVERLAY_CONTEXT_KEY]: makeOverlayContext({ close, dismiss, ...overrides }) }
      }
    })
  }
}

function actionButtons(wrapper) {
  return wrapper.action_buttons
}

beforeEach(() => {
  mockMutateAsync.mockReset()
})

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('CollectionCreate (index.vue)', () => {
  test('renders the title input and actions', () => {
    const { wrapper } = mountModal()
    expect(wrapper.title.exists()).toBe(true)
    expect(wrapper.actions.exists()).toBe(true)
  })

  test('submit button is disabled while the title is empty', () => {
    const { wrapper } = mountModal()
    const submit = actionButtons(wrapper)[1]
    expect(submit.props('disabled')).toBe(true)
  })

  test('submit button enables once a non-empty title is entered', async () => {
    const { wrapper } = mountModal()
    await wrapper.title.setValue('My Collection')

    expect(actionButtons(wrapper)[1].props('disabled')).toBe(false)
  })

  test('cancel button calls dismiss', async () => {
    const { wrapper, dismiss } = mountModal()
    await actionButtons(wrapper)[0].vm.$emit('press')
    expect(dismiss).toHaveBeenCalled()
  })

  test('submitting calls the mutation with the trimmed title and closes with the result', async () => {
    const collection = { id: 1, title: 'My Collection' }
    mockMutateAsync.mockResolvedValue(collection)
    const { wrapper, close } = mountModal()

    await wrapper.title.setValue('  My Collection  ')
    await actionButtons(wrapper)[1].vm.$emit('press')
    await flushPromises()

    expect(mockMutateAsync).toHaveBeenCalledWith('My Collection')
    expect(close).toHaveBeenCalledWith(collection)
  })

  test('submitting with an empty/whitespace-only title does not call the mutation', async () => {
    const { wrapper } = mountModal()
    await wrapper.title.setValue('   ')

    await actionButtons(wrapper)[1].vm.$emit('press')

    expect(mockMutateAsync).not.toHaveBeenCalled()
  })

  test('shows an error message when the mutation rejects', async () => {
    mockMutateAsync.mockRejectedValue(new Error('boom'))
    const { wrapper } = mountModal()

    await wrapper.title.setValue('My Collection')
    await actionButtons(wrapper)[1].vm.$emit('press')
    await flushPromises()

    expect(wrapper.error.exists()).toBe(true)
  })

  test('pressing enter in the title input submits', async () => {
    const collection = { id: 1, title: 'My Collection' }
    mockMutateAsync.mockResolvedValue(collection)
    const { wrapper } = mountModal()

    const input = wrapper.title
    await input.setValue('My Collection')
    await input.trigger('keyup', { key: 'Enter' })
    await flushPromises()

    expect(mockMutateAsync).toHaveBeenCalledWith('My Collection')
  })
})

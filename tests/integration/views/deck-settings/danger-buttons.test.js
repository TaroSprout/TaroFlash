import { describe, test, expect, vi } from 'vite-plus/test'
import { defineComponent, h, nextTick, ref, useAttrs } from 'vue'
import { DangerResetButton } from '@tests/support/views/deck-settings/sections/danger-reset-button/danger-reset-button'
import { DangerDeleteButton } from '@tests/support/views/deck-settings/sections/danger-delete-button/danger-delete-button'
import { deckDangerActionsKey } from '@/composables/deck/danger-actions'

const ButtonStub = defineComponent({
  name: 'UiButton',
  props: { loading: { type: Boolean, default: false } },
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
          disabled: props.loading,
          onClick: (e) => emit('press', e)
        },
        slots.default?.()
      )
  }
})

function mountWith(Section, opts = {}) {
  const onDelete = vi.fn()
  const onResetReviews = vi.fn()
  const deleting = ref(opts.deleting ?? false)
  const resetting_reviews = ref(opts.resetting_reviews ?? false)
  const danger = { onDelete, onResetReviews, deleting, resetting_reviews }
  const wrapper = Section.mount({
    global: {
      provide: { [deckDangerActionsKey]: danger },
      stubs: { UiButton: ButtonStub },
      mocks: { $t: (k) => k }
    }
  })
  return { wrapper, onDelete, onResetReviews, deleting, resetting_reviews }
}

describe('DangerResetButton', () => {
  test('renders with the shared testid', () => {
    const { wrapper } = mountWith(DangerResetButton)
    expect(wrapper.root.exists()).toBe(true)
  })

  test('invokes injected onResetReviews on click', async () => {
    const { wrapper, onResetReviews } = mountWith(DangerResetButton)
    await wrapper.root.trigger('click')
    expect(onResetReviews).toHaveBeenCalledTimes(1)
  })

  test('reflects the injected resetting_reviews loading state', async () => {
    const { wrapper, resetting_reviews } = mountWith(DangerResetButton)
    const btn = wrapper.root
    expect(btn.attributes('data-loading')).toBe('false')
    resetting_reviews.value = true
    await nextTick()
    expect(btn.attributes('data-loading')).toBe('true')
  })
})

describe('DangerDeleteButton', () => {
  test('renders with the shared testid', () => {
    const { wrapper } = mountWith(DangerDeleteButton)
    expect(wrapper.root.exists()).toBe(true)
  })

  test('invokes injected onDelete on click', async () => {
    const { wrapper, onDelete } = mountWith(DangerDeleteButton)
    await wrapper.root.trigger('click')
    expect(onDelete).toHaveBeenCalledTimes(1)
  })

  test('reflects the injected deleting loading state', async () => {
    const { wrapper, deleting } = mountWith(DangerDeleteButton)
    const btn = wrapper.root
    expect(btn.attributes('data-loading')).toBe('false')
    deleting.value = true
    await nextTick()
    expect(btn.attributes('data-loading')).toBe('true')
  })
})
